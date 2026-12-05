import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ORDER_SCHEMA = {
  type: 'json_schema',
  name: 'amway_orders',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['orders'],
    properties: {
      orders: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['last_name', 'first_name', 'date', 'order_number', 'amount', 'pv'],
          properties: {
            last_name: { type: 'string' },
            first_name: { type: 'string' },
            date: { type: 'string' },
            order_number: { type: 'string' },
            amount: { anyOf: [{ type: 'number' }, { type: 'null' }] },
            pv: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          },
        },
      },
    },
  },
};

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

async function grokResponses(image: string, useSchema: boolean) {
  const payload: Record<string, unknown> = {
    model: 'grok-4.7',
    input: [{
      role: 'user',
      content: [
        { type: 'input_image', image_url: image, detail: 'high' },
        { type: 'input_text', text: INSTRUCTIONS },
      ],
    }],
  };
  if (useSchema) payload.text = { format: ORDER_SCHEMA };
  else payload.text = { format: { type: 'json_object' } };
  return await fetch('https://api.x.ai/v1/responses', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

async function grokChat(image: string) {
  const payload = {
    model: 'grok-4.7',
    messages: [{
      role: 'user',
      content: [
        { type: 'image_url', image_url: { url: image, detail: 'high' } },
        { type: 'text', text: INSTRUCTIONS },
      ],
    }],
    response_format: { type: 'json_object' },
  };
  return await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function ordersFromGrok(data: unknown): { orders: Record<string, unknown>[]; raw: string } {
  const fromParsed = parsedObject(data);
  const raw = collectOutputText(data);
  const obj = fromParsed || parseOrdersJson(raw);
  return { orders: sanitizeOrders(orderList(obj)), raw };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const header = req.headers.get('Authorization') || '';
    const jwt = header.replace(/^Bearer\s+/i, '');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData.user) return json({ message: 'Sign in first.', code: 'auth' }, 401);
    const user = userData.user;
    const day = new Date().toISOString().slice(0, 10);
    const { data: row } = await admin.from('grok_usage').select('calls').eq('user_id', user.id).eq('day', day).maybeSingle();
    const calls = row?.calls || 0;
    if (calls >= 15) return json({ message: 'Grok limit reached for today. Try again tomorrow.', code: 'limit' }, 429);
    await admin.from('grok_usage').upsert({ user_id: user.id, day, calls: calls + 1 });

    const body = await req.json();
    const image = String(body.image || '');
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image) || image.length < 80) {
      return json({ message: 'Send a screenshot of the Amway order list.', code: 'bad_image' }, 400);
    }
    if (image.length > 6_000_000) {
      return json({ message: 'That photo is too large. Try a tighter crop of the order list.', code: 'too_large' }, 413);
    }

    let res = await grokResponses(image, true);
    if (res.status === 400) res = await grokResponses(image, false);
    if (!res.ok) {
      res = await grokChat(image);
    }
    if (!res.ok) {
      return json({ message: 'Could not reach the order reader. Try again in a moment.', code: 'upstream' }, 502);
    }
    let data = await res.json();
    let extracted = ordersFromGrok(data);
    if (!extracted.orders.length && !extracted.raw.trim()) {
      const retry = await grokChat(image);
      if (retry.ok) {
        data = await retry.json();
        extracted = ordersFromGrok(data);
      }
    }
    if (!extracted.raw.trim() && !extracted.orders.length) {
      return json({
        orders: [],
        code: 'empty_output',
        message: 'Grok sent an empty reply. Try the screenshot again.',
      }, 200);
    }
    if (!extracted.orders.length && extracted.raw.trim() && !parseOrdersJson(extracted.raw) && !parsedObject(data)) {
      return json({
        orders: [],
        code: 'parse_error',
        message: 'Grok replied but we could not read the order list. Try the screenshot again.',
      }, 200);
    }
    return json({ orders: extracted.orders, code: extracted.orders.length ? 'ok' : 'empty' });
  } catch (_err) {
    return json({ message: 'Could not read that screenshot. Try again in a moment.', code: 'error' }, 500);
  }
});
