import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

function outputText(data: { output_text?: string; output?: { content?: { text?: string }[] }[] }) {
  if (data.output_text) return data.output_text;
  const chunks: string[] = [];
  for (const item of data.output || []) {
    for (const part of item.content || []) if (part.text) chunks.push(part.text);
  }
  return chunks.join('\n');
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
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  return '';
}

function personName(row: Record<string, unknown>): string {
  const last = String(row.last_name ?? '').trim();
  const first = String(row.first_name ?? '').trim();
  if (first && last) return `${first} ${last}`;
  const raw = String(row.name ?? '').trim().replace(/\s+/g, ' ');
  const comma = raw.match(/^([^,]+),\s*(.+)$/);
  if (comma) return `${comma[2].trim()} ${comma[1].trim()}`;
  return raw;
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
    const order_number = digits(row.order_number);
    const amount = num(row.amount);
    const pv = num(row.pv);
    if (!name && !order_number && !date) continue;
    const key = order_number || `${name}|${date}|${amount}|${pv}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      first_name: String(row.first_name ?? '').trim(),
      last_name: String(row.last_name ?? '').trim(),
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
  'Read every visible customer order row. Ignore search, nav, banners, and the Filter label.',
  'Month chips (like November 2026) are section headers only — they are not orders.',
  'Each order row looks like:',
  '- Name as Last, First (example: Cundiff, Carter)',
  '- Date as MM/DD/YYYY',
  '- A green check plus the text Customer Receipt - {orderNumber}',
  '- A dollar amount like $360.44',
  '- A PV line like 87.76 VCS PV',
  'Reply with JSON only, no markdown.',
  'Shape: {"orders":[{"last_name":"","first_name":"","date":"YYYY-MM-DD","order_number":"","amount":0,"pv":0}]}',
  'Convert dates to YYYY-MM-DD. amount and pv are numbers, not strings. Strip $ and the words VCS PV.',
  'If a field is cut off, blurry, or hidden, use null for that field and still return the row.',
  'Do not invent orders that are not in the screenshot. If none are visible, return {"orders":[]}.',
].join('\n');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const header = req.headers.get('Authorization') || '';
    const jwt = header.replace(/^Bearer\s+/i, '');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData.user) return json({ message: 'Sign in first.' }, 401);
    const user = userData.user;
    const day = new Date().toISOString().slice(0, 10);
    const { data: row } = await admin.from('grok_usage').select('calls').eq('user_id', user.id).eq('day', day).maybeSingle();
    const calls = row?.calls || 0;
    if (calls >= 15) return json({ message: 'Grok limit reached for today. Try again tomorrow.' }, 429);
    await admin.from('grok_usage').upsert({ user_id: user.id, day, calls: calls + 1 });

    const body = await req.json();
    const image = String(body.image || '');
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image) || image.length < 80) {
      return json({ message: 'Send a screenshot of the Amway order list.' }, 400);
    }
    if (image.length > 6_000_000) {
      return json({ message: 'That photo is too large. Try a tighter crop of the order list.' }, 413);
    }

    const payload: Record<string, unknown> = {
      model: 'grok-4.7',
      input: [{
        role: 'user',
        content: [
          { type: 'input_image', image_url: image, detail: 'high' },
          { type: 'input_text', text: INSTRUCTIONS },
        ],
      }],
      reasoning: { effort: 'low' },
    };

    let res = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.status === 400) {
      delete payload.reasoning;
      res = await fetch('https://api.x.ai/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
    if (!res.ok) return json({ message: 'Could not read that screenshot. Try a clearer photo of the order list.' }, 502);
    const data = await res.json();
    const raw = outputText(data).trim().replace(/^```json\s*|```$/g, '');
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    const parsed = JSON.parse(start >= 0 ? raw.slice(start, end + 1) : raw);
    const orders = sanitizeOrders(parsed.orders);
    return json({ orders });
  } catch (_err) {
    return json({ message: 'Could not read that screenshot. Try a clearer photo of the order list.' }, 500);
  }
});
