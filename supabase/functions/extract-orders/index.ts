import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const GROK_MS = 35000;
/** Grok vision payloads stay reliable under ~200 KiB raw JPEG (base64 expands in JSON). */
const MAX_IMAGE_CHARS = 280_000;
const MAX_IMAGE_BYTES = 200_000;
const EXTRACT_ORDERS_BUILD = 'security-reserve-cleanup-v1';
const SIGNED_URL_SECONDS = 120;
const VISION_MODELS = ['grok-4.7', 'grok-2-vision-1212', 'grok-2-vision-0811'] as const;
const PATH_RE = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]+\.jpe?g$/i;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

function serviceKey() {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (!raw) throw new Error('No server key');
  const parsed = JSON.parse(raw);
  return parsed.default || Object.values(parsed)[0];
}

type AdminRpc = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
};

function quotaMissing(error: { message?: string; code?: string } | null, name: string) {
  const msg = (error && error.message) || '';
  return !!error && (error.code === 'PGRST202' || new RegExp(name + '|schema cache', 'i').test(msg));
}

async function reservePhotoQuota(admin: AdminRpc, userId: string): Promise<{ blocked: Response | null; reservationId: string }> {
  const { data, error } = await admin.rpc('reserve_grok_credit', { p_user_id: userId, p_kind: 'photo' });
  const payload = data && typeof data === 'object' ? data as { status?: string; reservation_id?: string } : null;
  if (!error && payload && payload.status === 'ok' && payload.reservation_id) {
    return { blocked: null, reservationId: String(payload.reservation_id) };
  }
  if (quotaMissing(error, 'reserve_grok_credit')) {
    return {
      blocked: json({
        message: 'Grok limit is not configured yet. Apply the grok usage SQL in Supabase, then try again.',
        code: 'limit_config',
      }, 503),
      reservationId: '',
    };
  }
  if (error) {
    console.error('extract-orders quota', ((error && error.message) || '').slice(0, 180));
    return { blocked: json({ message: 'Grok limit could not be checked. Try again later.', code: 'limit' }, 503), reservationId: '' };
  }
  if (payload && payload.status === 'failures') {
    return { blocked: json({ message: 'Too many failed Grok tries today. Try again tomorrow.', code: 'failures' }, 429), reservationId: '' };
  }
  return { blocked: json({ message: 'Photo upload limit reached for today. Try again tomorrow.', code: 'limit' }, 429), reservationId: '' };
}

async function finishPhotoQuota(admin: AdminRpc, reservationId: string): Promise<number> {
  const { data, error } = await admin.rpc('finish_grok_credit', { p_reservation_id: reservationId });
  if (error) {
    console.error('extract-orders success count', (error.message || '').slice(0, 180));
    return 0;
  }
  const n = Number(data);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function releasePhotoQuota(admin: AdminRpc, reservationId: string, failed: boolean) {
  if (!reservationId) return;
  const { error } = await admin.rpc('release_grok_credit', { p_reservation_id: reservationId, p_failed: failed });
  if (error) console.error('extract-orders failure count', (error.message || '').slice(0, 180));
}

async function removeScreenshot(
  admin: { storage: { from: (bucket: string) => { remove: (paths: string[]) => Promise<{ error: { message?: string } | null }> } } },
  path: string | null,
) {
  if (!path) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { error } = await admin.storage.from('order-screenshots').remove([path]);
      if (!error) return;
      console.error('extract-orders delete screenshot', (error.message || '').slice(0, 180));
    } catch (err) {
      console.error('extract-orders delete screenshot', String(err).slice(0, 180));
    }
  }
}

async function cleanupOldScreenshots(
  admin: {
    storage: {
      from: (bucket: string) => {
        list: (path: string, opts: { limit: number }) => Promise<{ data: { name: string; created_at?: string; updated_at?: string }[] | null; error: { message?: string } | null }>;
        remove: (paths: string[]) => Promise<{ error: { message?: string } | null }>;
      };
    };
  },
) {
  const cutoff = Date.now() - 15 * 60 * 1000;
  try {
    const { data: folders } = await admin.storage.from('order-screenshots').list('', { limit: 1000 });
    const stale: string[] = [];
    for (const folder of folders || []) {
      if (!folder.name) continue;
      const { data: files } = await admin.storage.from('order-screenshots').list(folder.name, { limit: 1000 });
      for (const file of files || []) {
        if (!file.name) continue;
        const created = Date.parse(file.created_at || file.updated_at || '') || 0;
        if (created && created < cutoff) stale.push(folder.name + '/' + file.name);
      }
    }
    if (stale.length) await removeScreenshotPaths(admin, stale);
  } catch (err) {
    console.error('extract-orders stale screenshot cleanup', String(err).slice(0, 180));
  }
}

async function removeScreenshotPaths(
  admin: { storage: { from: (bucket: string) => { remove: (paths: string[]) => Promise<{ error: { message?: string } | null }> } } },
  paths: string[],
) {
  if (!paths.length) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { error } = await admin.storage.from('order-screenshots').remove(paths);
      if (!error) return;
    } catch (_err) {}
  }
}

function partText(part: unknown): string {
  if (typeof part === 'string') return part;
  if (!part || typeof part !== 'object') return '';
  const p = part as Record<string, unknown>;
  if (p.type === 'reasoning') return '';
  if (typeof p.text === 'string') return p.text;
  if (typeof p.output_text === 'string') return p.output_text;
  return '';
}

function collectOutputText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;
  if (typeof d.output_text === 'string' && d.output_text.trim()) return d.output_text;
  if (d.output_parsed && typeof d.output_parsed === 'object') return JSON.stringify(d.output_parsed);
  const chunks: string[] = [];
  const output = Array.isArray(d.output) ? d.output : [];
  for (const item of output) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    if (o.type === 'reasoning') continue;
    chunks.push(partText(o));
    if (typeof o.content === 'string') chunks.push(o.content);
    if (Array.isArray(o.content)) o.content.forEach((part) => chunks.push(partText(part)));
  }
  const choices = Array.isArray(d.choices) ? d.choices : [];
  for (const choice of choices) {
    if (!choice || typeof choice !== 'object') continue;
    const msg = (choice as Record<string, unknown>).message;
    if (!msg || typeof msg !== 'object') continue;
    const content = (msg as Record<string, unknown>).content;
    if (typeof content === 'string') chunks.push(content);
    if (Array.isArray(content)) content.forEach((part) => chunks.push(partText(part)));
  }
  return chunks.filter((s) => s && s.trim()).join('\n');
}

function parsedObject(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.output_parsed && typeof d.output_parsed === 'object' && !Array.isArray(d.output_parsed)) {
    return d.output_parsed as Record<string, unknown>;
  }
  return null;
}

function parseOrdersJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (!cleaned) return null;
  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return { orders: v };
      if (v && typeof v === 'object') return v as Record<string, unknown>;
      return null;
    } catch {
      return null;
    }
  };
  const direct = tryParse(cleaned);
  if (direct) return direct;
  const obj = cleaned.match(/\{[\s\S]*\}/);
  if (obj) {
    const fromObj = tryParse(obj[0]);
    if (fromObj) return fromObj;
  }
  const arr = cleaned.match(/\[[\s\S]*\]/);
  if (arr) return tryParse(arr[0]);
  return null;
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function digits(v: unknown): string {
  return String(v ?? '').replace(/\D/g, '');
}

function isoDate(v: unknown): string {
  const s = String(v ?? '').trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  return '';
}

function personName(row: Record<string, unknown>): string {
  const last = String(row.last_name ?? row.lastName ?? '').trim();
  const first = String(row.first_name ?? row.firstName ?? '').trim();
  if (first && last) return `${first} ${last}`;
  const raw = String(row.name ?? '').trim().replace(/\s+/g, ' ');
  const comma = raw.match(/^([^,]+),\s*(.+)$/);
  if (comma) return `${comma[2].trim()} ${comma[1].trim()}`;
  return raw;
}

function orderList(parsed: Record<string, unknown> | null): unknown {
  if (!parsed) return [];
  if (Array.isArray(parsed.orders)) return parsed.orders;
  if (Array.isArray(parsed.receipts)) return parsed.receipts;
  if (Array.isArray(parsed.items)) return parsed.items;
  return [];
}

function sanitizeOrders(raw: unknown): Record<string, unknown>[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const name = personName(row);
    const date = isoDate(row.date);
    const order_number = digits(row.order_number || row.orderNumber || row.receipt);
    const amount = num(row.amount);
    const pv = num(row.pv);
    if (!name && !order_number && !date) continue;
    const key = order_number || `${name}|${date}|${amount}|${pv}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      first_name: String(row.first_name ?? row.firstName ?? '').trim(),
      last_name: String(row.last_name ?? row.lastName ?? '').trim(),
      name,
      date,
      order_number,
      amount,
      pv,
    });
    if (out.length >= 40) break;
  }
  return out;
}

const INSTRUCTIONS = [
  'This is a screenshot of Amway My Customers → Customer Lists & Orders on account.amway.com.',
  'Read every visible customer order row. Ignore search, nav, banners, Filter, and month chips (August 2026, July 2026, etc.).',
  'Each order row looks like:',
  '- Name as Last, First (example: Cundiff, Carter or JONES, WESLEY). Keep the names you see, including ALL CAPS.',
  '- Date as MM/DD/YYYY',
  '- A green check plus Customer Receipt - {orderNumber}',
  '- A dollar amount like $168.00',
  '- A PV line like 30.43 VCS PV',
  'Return JSON only matching {"orders":[{"last_name":"","first_name":"","date":"YYYY-MM-DD","order_number":"","amount":0,"pv":0}]}',
  'Convert dates to YYYY-MM-DD. amount and pv are numbers. Strip $ and the words VCS PV.',
  'If a field is cut off or hidden, use null for that field and still return the row.',
  'Do not invent orders. If none are visible, return {"orders":[]}.',
].join('\n');

type HopFail = { hop: string; status: number; error: string; timedOut?: boolean };

async function snippetFromResponse(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const j = JSON.parse(text);
    return String(j.error?.message || j.message || text).slice(0, 280);
  } catch {
    return text.slice(0, 280);
  }
}

async function fetchGrok(
  hop: string,
  url: string,
  payload: unknown,
): Promise<{ ok: Response } | { fail: HopFail }> {
  const key = Deno.env.get('XAI_API_KEY') || '';
  if (!key) {
    console.error('extract-orders missing XAI_API_KEY');
    return { fail: { hop, status: 0, error: 'XAI_API_KEY is not set on extract-orders' } };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GROK_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    if (res.ok) return { ok: res };
    const error = await snippetFromResponse(res);
    console.error('extract-orders grok fail', hop, res.status, error);
    return { fail: { hop, status: res.status, error } };
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'AbortError' || /abort/i.test(e.message));
    const error = timedOut ? 'timed out after ' + GROK_MS + 'ms' : (e instanceof Error ? e.message : String(e));
    console.error('extract-orders grok throw', hop, error);
    return { fail: { hop, status: 0, error, timedOut } };
  } finally {
    clearTimeout(timer);
  }
}

function withHopAndError(message: string, fail: HopFail): string {
  let out = message;
  const err = String(fail.error || '').trim();
  if (err && !out.includes(err.slice(0, 48))) out += ' ' + err.slice(0, 160);
  if (fail.hop) out += ' (hop: ' + fail.hop + ')';
  return out;
}

function failPayload(fail: HopFail) {
  const missingKey = fail.status === 401 || fail.status === 403 || /XAI_API_KEY/.test(fail.error);
  const code = fail.timedOut ? 'timeout' : (missingKey ? 'missing_key' : 'upstream');
  let message = code === 'timeout'
    ? 'The order reader timed out. Try a tighter crop of the list.'
    : code === 'missing_key'
      ? 'Order reader is not configured. Set XAI_API_KEY on extract-orders.'
      : 'Could not reach the order reader (Grok HTTP ' + (fail.status || 'error') + ').';
  if (code === 'upstream' && /image|too large|payload/i.test(fail.error)) {
    message = 'That photo may be too large for Grok. Crop to the order list and try again.';
  }
  message = withHopAndError(message, fail);
  return json({
    message,
    code,
    hop: fail.hop,
    grok_status: fail.status,
    grok_error: fail.error,
    orders: [],
  }, 200);
}

function ordersFromGrok(data: unknown): { orders: Record<string, unknown>[]; raw: string } {
  const fromParsed = parsedObject(data);
  const raw = collectOutputText(data);
  const obj = fromParsed || parseOrdersJson(raw);
  return { orders: sanitizeOrders(orderList(obj)), raw };
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return 'data:' + mime + ';base64,' + btoa(binary);
}

type ExtractIn = { image?: string; path?: string };

async function parseExtractBody(req: Request, contentLength: string | null): Promise<ExtractIn | Response> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('image/')) {
    const buf = new Uint8Array(await req.arrayBuffer());
    const mime = (contentType.split(';')[0].trim() || 'image/jpeg').replace('image/jpg', 'image/jpeg');
    console.log('extract-orders image-bytes', { bytes: buf.byteLength, mime, hasKey: !!Deno.env.get('XAI_API_KEY') });
    if (!/^image\/(jpeg|png|webp)$/i.test(mime) || buf.byteLength < 80) {
      return json({ message: 'Send a screenshot of the Amway order list.', code: 'bad_image' }, 400);
    }
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      return json({ message: 'That photo is too large. Try a tighter crop of the order list.', code: 'too_large' }, 413);
    }
    return { image: bytesToDataUrl(buf, mime) };
  }
  let body: { image?: unknown; path?: unknown };
  try {
    body = await req.json();
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error('extract-orders body parse', detail, { contentLength, contentType });
    return json({
      message: 'That photo is too large or was cut off. Try a tighter crop of the list.',
      code: 'bad_body',
      detail: detail.slice(0, 180),
      content_length: contentLength,
    }, 413);
  }
  const bodyKeys = Object.keys(body);
  const pathRaw = body.path != null ? String(body.path).replace(/^\/+/, '').trim() : '';
  const image = String(body.image || '');
  console.log('extract-orders body keys', {
    build: EXTRACT_ORDERS_BUILD,
    keys: bodyKeys,
    pathLen: pathRaw.length,
    imageChars: image.length,
    hasKey: !!Deno.env.get('XAI_API_KEY'),
  });
  if (pathRaw) {
    if (!PATH_RE.test(pathRaw)) {
      return json({
        message: 'Invalid screenshot path.',
        code: 'bad_path',
        detail: pathRaw.slice(0, 120),
      }, 400);
    }
    return { path: pathRaw };
  }
  if (bodyKeys.length === 1 && bodyKeys[0] === 'path') {
    return json({
      message: 'Missing screenshot path. Upload the photo again.',
      code: 'bad_path',
      detail: 'path was empty',
    }, 400);
  }
  if (!image && bodyKeys.includes('path')) {
    return json({
      message: 'Missing or invalid screenshot path.',
      code: 'bad_path',
      detail: 'path field present but not usable',
    }, 400);
  }
  console.log('extract-orders image', { imageChars: image.length });
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image) || image.length < 80) {
    return json({
      message: 'Send a screenshot of the Amway order list.',
      code: 'bad_image',
      detail: 'keys=' + bodyKeys.join(',') + '; need image data URL or path',
    }, 400);
  }
  if (image.length > MAX_IMAGE_CHARS) {
    return json({ message: 'That photo is too large. Try a tighter crop of the order list.', code: 'too_large' }, 413);
  }
  return { image };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const contentLength = req.headers.get('content-length');
  console.log('extract-orders hit', req.method, {
    build: EXTRACT_ORDERS_BUILD,
    contentLength,
    contentType: req.headers.get('content-type'),
    hasAuth: req.headers.has('Authorization'),
  });
  let photoAdmin: AdminRpc | null = null;
  let grokAttempted = false;
  let quotaSettled = false;
  let reservationId = '';
  let storedPath: string | null = null;
  let adminClient: ReturnType<typeof createClient> | null = null;
  try {
    const header = req.headers.get('Authorization') || '';
    const jwt = header.replace(/^Bearer\s+/i, '');
    const looksLikeUserJwtEarly = jwt.split('.').length === 3 && !/^sb_/i.test(jwt);
    if (!looksLikeUserJwtEarly) {
      return json({
        message: 'Sign in first. The order reader did not get your session.',
        code: 'auth',
      }, 401);
    }
    const loaded = await parseExtractBody(req, contentLength);
    if (loaded instanceof Response) return loaded;

    const looksLikeUserJwt = jwt.split('.').length === 3 && !/^sb_/i.test(jwt);
    console.log('extract-orders auth', { jwtLen: jwt.length, looksLikeUserJwt, hasKey: !!Deno.env.get('XAI_API_KEY') });
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
    adminClient = admin;
    await cleanupOldScreenshots(admin);
    const { data: userData, error: userError } = looksLikeUserJwt
      ? await admin.auth.getUser(jwt)
      : { data: { user: null }, error: { message: jwt ? 'Authorization was an API key, not a user session' : 'No Authorization bearer token' } };
    if (userError || !userData.user) {
      const detail = (userError && 'message' in userError ? String(userError.message) : 'no user').slice(0, 180);
      console.error('extract-orders auth fail', detail, { jwtLen: jwt.length });
      return json({
        message: looksLikeUserJwt
          ? 'Sign in first. Session could not be verified.'
          : 'Sign in first. The order reader did not get your session.',
        code: 'auth',
        detail,
      }, 401);
    }
    const user = userData.user;
    let image = loaded.image || '';
    let signedImageUrl = '';
    if (loaded.path) {
      storedPath = loaded.path;
      if (!loaded.path.startsWith(user.id + '/')) {
        storedPath = null;
        return json({ message: 'That screenshot is not yours.', code: 'auth' }, 403);
      }
      const { data: file, error: dlErr } = await admin.storage.from('order-screenshots').download(loaded.path);
      if (dlErr || !file) {
        console.error('extract-orders storage download', dlErr?.message);
        return json({
          message: 'Could not read the stored screenshot. Apply the order-screenshots storage migration.',
          code: 'storage',
          detail: (dlErr && dlErr.message) || 'empty file',
          orders: [],
        }, 200);
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.byteLength < 80) {
        return json({
          message: 'Stored screenshot was empty or unreadable.',
          code: 'storage_empty',
          detail: loaded.path,
          orders: [],
        }, 200);
      }
      if (buf.byteLength > MAX_IMAGE_BYTES) {
        return json({ message: 'That photo is too large. Try a tighter crop of the order list.', code: 'too_large' }, 413);
      }
      image = bytesToDataUrl(buf, 'image/jpeg');
      const { data: signed, error: signErr } = await admin.storage.from('order-screenshots').createSignedUrl(
        loaded.path,
        SIGNED_URL_SECONDS,
      );
      if (signErr) console.error('extract-orders signed-url', signErr.message);
      if (signed?.signedUrl && /^https?:\/\//i.test(signed.signedUrl)) signedImageUrl = signed.signedUrl;
      console.log('extract-orders stored-image', {
        bytes: buf.byteLength,
        path: loaded.path,
        hasSignedUrl: !!signedImageUrl,
      });
    }
    if (!image) {
      return json({
        message: loaded.path
          ? 'Could not build an image from the stored screenshot.'
          : 'Send a screenshot of the Amway order list.',
        code: loaded.path ? 'storage_decode' : 'bad_image',
        detail: loaded.path || 'no image after load',
        orders: [],
      }, loaded.path ? 200 : 400);
    }
    if (!Deno.env.get('XAI_API_KEY')) {
      return failPayload({ hop: 'config', status: 0, error: 'XAI_API_KEY is not set on extract-orders' });
    }
    photoAdmin = admin;
    const reserved = await reservePhotoQuota(admin, user.id);
    if (reserved.blocked) return reserved.blocked;
    reservationId = reserved.reservationId;
    grokAttempted = true;

    type Hop = { hop: string; url: string; payload: Record<string, unknown> };

    function grokHopsFor(imageUrl: string, model: string): Hop[] {
      const visionUserContent = [
        { type: 'input_image', image_url: imageUrl, detail: 'low' },
        { type: 'input_text', text: INSTRUCTIONS },
      ];
      const responsesBase: Record<string, unknown> = {
        model,
        store: false,
        input: [{ role: 'user', content: visionUserContent }],
      };
      const chatMessages = [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: imageUrl, detail: 'low' } },
          { type: 'text', text: INSTRUCTIONS },
        ],
      }];
      return [
        {
          hop: 'responses',
          url: 'https://api.x.ai/v1/responses',
          payload: {
            ...responsesBase,
            text: { format: { type: 'json_object' } },
            reasoning: { effort: 'low' },
          },
        },
        {
          hop: 'responses-no-reasoning',
          url: 'https://api.x.ai/v1/responses',
          payload: {
            ...responsesBase,
            text: { format: { type: 'json_object' } },
          },
        },
        {
          hop: 'responses-plain',
          url: 'https://api.x.ai/v1/responses',
          payload: { ...responsesBase },
        },
        {
          hop: 'chat',
          url: 'https://api.x.ai/v1/chat/completions',
          payload: {
            model,
            messages: chatMessages,
            response_format: { type: 'json_object' },
          },
        },
        {
          hop: 'chat-plain',
          url: 'https://api.x.ai/v1/chat/completions',
          payload: { model, messages: chatMessages },
        },
      ];
    }

    async function runHopChain(hops: Hop[]): Promise<{ ok: Response } | { fail: HopFail }> {
      let lastFail: HopFail = { hop: 'init', status: 0, error: 'no hop ran' };
      for (const step of hops) {
        const hopResult = await fetchGrok(step.hop, step.url, step.payload);
        if ('ok' in hopResult) return hopResult;
        lastFail = hopResult.fail;
        if (hopResult.fail.status !== 400) return { fail: lastFail };
      }
      return { fail: lastFail };
    }

    const imageSources: { label: string; url: string }[] = [];
    if (signedImageUrl) imageSources.push({ label: 'signed-url', url: signedImageUrl });
    if (image && image !== signedImageUrl) imageSources.push({ label: 'data-url', url: image });
    else if (!imageSources.length && image) imageSources.push({ label: 'data-url', url: image });

    console.log('extract-orders grok image', {
      build: EXTRACT_ORDERS_BUILD,
      imageChars: image.length,
      sources: imageSources.map((s) => s.label),
    });

    let lastFail: HopFail = { hop: 'init', status: 0, error: 'no vision attempt' };
    let grokOk: Response | null = null;
    outer:
    for (const source of imageSources) {
      for (const model of VISION_MODELS) {
        const chain = await runHopChain(grokHopsFor(source.url, model));
        if ('ok' in chain) {
          grokOk = chain.ok;
          break outer;
        }
        lastFail = chain.fail;
        console.error('extract-orders vision fail', {
          source: source.label,
          model,
          hop: lastFail.hop,
          status: lastFail.status,
        });
        if (lastFail.status !== 400) break outer;
      }
    }

    if (!grokOk) {
      await releasePhotoQuota(admin, reservationId, true);
      quotaSettled = true;
      return failPayload(lastFail);
    }

    const data = await grokOk.json();
    const extracted = ordersFromGrok(data);
    if (!extracted.raw.trim() && !extracted.orders.length) {
      await releasePhotoQuota(admin, reservationId, true);
      quotaSettled = true;
      return json({
        orders: [],
        code: 'empty_output',
        message: 'Grok sent an empty reply. Try the screenshot again.',
      }, 200);
    }
    if (!extracted.orders.length && extracted.raw.trim() && !parseOrdersJson(extracted.raw) && !parsedObject(data)) {
      await releasePhotoQuota(admin, reservationId, true);
      quotaSettled = true;
      return json({
        orders: [],
        code: 'parse_error',
        message: 'Grok replied but we could not read the order list. Try the screenshot again.',
      }, 200);
    }
    const photoUploads = await finishPhotoQuota(admin, reservationId);
    quotaSettled = true;
    return json({
      orders: extracted.orders,
      code: extracted.orders.length ? 'ok' : 'empty',
      credit_used: true,
      photo_uploads: photoUploads,
      photo_limit: 10,
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'AbortError' || /abort/i.test(err.message));
    const detail = err instanceof Error ? err.message : String(err);
    console.error('extract-orders throw', detail);
    if (photoAdmin && reservationId && grokAttempted && !quotaSettled) {
      await releasePhotoQuota(photoAdmin, reservationId, true);
      quotaSettled = true;
    } else if (photoAdmin && reservationId && !quotaSettled) {
      await releasePhotoQuota(photoAdmin, reservationId, false);
      quotaSettled = true;
    }
    if (timedOut) return failPayload({ hop: 'handler', status: 0, error: detail, timedOut: true });
    if (detail === 'No server key') {
      return json({ message: 'Order reader is missing the Supabase service key.', code: 'server_key', orders: [] }, 200);
    }
    return json({
      message: 'Could not read that screenshot. ' + detail.slice(0, 180),
      code: 'error',
      detail: detail.slice(0, 180),
      orders: [],
    }, 200);
  } finally {
    if (adminClient && reservationId && !quotaSettled) {
      await releasePhotoQuota(adminClient, reservationId, grokAttempted);
    }
    if (adminClient) await removeScreenshot(adminClient, storedPath);
  }
});
