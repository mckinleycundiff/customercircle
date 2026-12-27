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

type AdminRpc = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
};

function quotaMissing(error: { message?: string; code?: string } | null, name: string) {
  const msg = (error && error.message) || '';
  return !!error && (error.code === 'PGRST202' || new RegExp(name + '|schema cache', 'i').test(msg));
}

async function reserveChatQuota(admin: AdminRpc, userId: string): Promise<{ blocked: Response | null; reservationId: string }> {
  const { data, error } = await admin.rpc('reserve_grok_credit', { p_user_id: userId, p_kind: 'chat' });
  const payload = data && typeof data === 'object' ? data as { status?: string; reservation_id?: string } : null;
  if (!error && payload && payload.status === 'ok' && payload.reservation_id) {
    return { blocked: null, reservationId: String(payload.reservation_id) };
  }
  if (quotaMissing(error, 'reserve_grok_credit')) {
    return {
      blocked: json({ message: 'Grok limit is not configured yet. Apply the grok usage SQL in Supabase, then try again.', code: 'limit_config' }, 503),
      reservationId: '',
    };
  }
  if (error) {
    console.error('smooth-function quota', ((error && error.message) || '').slice(0, 180));
    return { blocked: json({ message: 'Grok limit could not be checked. Try again later.', code: 'limit' }, 503), reservationId: '' };
  }
  if (payload && payload.status === 'failures') {
    return { blocked: json({ message: 'Too many failed Grok tries today. Try again tomorrow.', code: 'failures' }, 429), reservationId: '' };
  }
  return { blocked: json({ message: 'Grok limit reached for today. Send one command at a time.', code: 'limit' }, 429), reservationId: '' };
}

async function finishChatQuota(admin: AdminRpc, reservationId: string): Promise<number> {
  const { data, error } = await admin.rpc('finish_grok_credit', { p_reservation_id: reservationId });
  if (error) {
    console.error('smooth-function success count', (error.message || '').slice(0, 180));
    return 0;
  }
  const n = Number(data);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function chatCreditPayload(grokCalls: number) {
  return { credit_used: true, grok_calls: grokCalls, grok_limit: 15 };
}

async function releaseChatQuota(admin: AdminRpc, reservationId: string, failed: boolean) {
  if (!reservationId) return;
  const { error } = await admin.rpc('release_grok_credit', { p_reservation_id: reservationId, p_failed: failed });
  if (error) console.error('smooth-function failure count', (error.message || '').slice(0, 180));
}

function outputText(data: { output_text?: string; output?: { content?: { text?: string }[] }[] }) {
  if (data.output_text) return data.output_text;
  const chunks: string[] = [];
  for (const item of data.output || []) {
    for (const part of item.content || []) if (part.text) chunks.push(part.text);
  }
  return chunks.join('\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let admin: ReturnType<typeof createClient> | null = null;
  let userId = '';
  let grokAttempted = false;
  let reservationId = '';
  let quotaSettled = false;
  try {
    const header = req.headers.get('Authorization') || '';
    const jwt = header.replace(/^Bearer\s+/i, '');
    admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData.user) return json({ message: 'Sign in first.' }, 401);
    const user = userData.user;
    userId = user.id;
    const reserved = await reserveChatQuota(admin, user.id);
    if (reserved.blocked) return reserved.blocked;
    reservationId = reserved.reservationId;
    const body = await req.json();
    const text = String(body.text || '').slice(0, 1000);
    const names = Array.isArray(body.customers) ? body.customers.map((n: unknown) => String(n)).slice(0, 200) : [];
    const classify = body.mode === 'classify-question';
    const instructions = classify
      ? [
        'Classify one CustomerCircle question. Reply with JSON only, no markdown.',
        'Do not answer the question. Do not invent facts, dates, amounts, PV, or people.',
        'Shape: {"query":{"kind":"","name":"","field":"","type":""}} or {"query":null}',
        'kind must be one of: reached_in_range, last_contact, last_activity_detail, activity_count, customer_count, reach_count, never_contacted, not_contacted_in, reminders_due, reminder_for, customer_info, coming_up, customer_type, amway_members, amway_member_status, membership_anniversary, purchases_for, orders_in_range, became_customers, prospects_no_followup.',
        'name: full name copied from the customer list when the question is about one person, else "".',
        'field: how_met or preferred for customer_info, else "".',
        'type: Call, Text, Email, or Meeting for activity_count, else "".',
        'If this is a command to add, log, remind, share, or suggest, return {"query":null}.',
        'If you cannot tell, return {"query":null}.',
        'Customers: ' + names.join(', '),
        'Question: ' + text,
      ].join('\n')
      : [
        'Turn the note into CustomerCircle actions. Reply with JSON only, no markdown.',
        'Shape: {"actions":[{"kind":"add-customer","name":"","how_met":""}|{"kind":"log-activity","name":"","type":"Call|Text|Email|Meeting|Purchase|Sample|Follow-up|Note","notes":""}|{"kind":"reminder","name":"","when":"friday","action":""}|{"kind":"open-contact","name":""}]}',
        'For log, reminder, and open-contact, copy the full name from the customer list. Do not return the nickname the user typed.',
        'You may infer a close match. A shorter first name, a misspelling, or a missing last name counts when only one customer fits.',
        'Example: "West Jones" is "Wesley Jones" when Wesley Jones is the only Jones. "sarah" is "Sarah Johnson" when she is the only Sarah.',
        'If two customers fit, leave that person out. Use add-customer only when nobody on the list is a reasonable match. Do not invent a stranger.',
        'If you cannot tell, return {"actions":[]}.',
        'Customers: ' + names.join(', '),
        'Note: ' + text,
      ].join('\n');

    const payload = { model: 'grok-4.7', input: instructions, reasoning: { effort: 'low' } };
    grokAttempted = true;
    let res = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.status === 400) {
      delete (payload as { reasoning?: unknown }).reasoning;
      res = await fetch('https://api.x.ai/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + Deno.env.get('XAI_API_KEY'), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
    if (!res.ok) {
      await releaseChatQuota(admin, reservationId, true);
      quotaSettled = true;
      return json({ message: 'Grok could not read that. Try one command at a time.' }, 502);
    }
    const data = await res.json();
    const raw = outputText(data).trim().replace(/^```json\s*|```$/g, '');
    const parsed = JSON.parse(raw);
    const grokCalls = await finishChatQuota(admin, reservationId);
    quotaSettled = true;
    const credit = chatCreditPayload(grokCalls);
    if (classify) {
      const query = parsed && parsed.query && typeof parsed.query === 'object' ? parsed.query : null;
      const allowed = new Set([
        'reached_in_range', 'last_contact', 'last_activity_detail', 'activity_count', 'customer_count',
        'reach_count', 'never_contacted', 'not_contacted_in', 'reminders_due', 'reminder_for',
        'customer_info', 'coming_up', 'customer_type', 'amway_members', 'amway_member_status',
        'membership_anniversary', 'purchases_for', 'orders_in_range', 'became_customers', 'prospects_no_followup',
      ]);
      if (!query || !allowed.has(String(query.kind || ''))) return json({ query: null, ...credit });
      return json({
        query: {
          kind: String(query.kind),
          name: String(query.name || '').slice(0, 80),
          field: query.field === 'how_met' || query.field === 'preferred' ? query.field : '',
          type: String(query.type || '').slice(0, 20),
        },
        ...credit,
      });
    }
    return json({
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 6) : [],
      ...credit,
    });
  } catch (_err) {
    if (admin && reservationId && grokAttempted && !quotaSettled) await releaseChatQuota(admin, reservationId, true);
    else if (admin && reservationId && !quotaSettled) await releaseChatQuota(admin, reservationId, false);
    return json({ message: 'Grok could not read that. Try one command at a time.' }, 500);
  }
});
