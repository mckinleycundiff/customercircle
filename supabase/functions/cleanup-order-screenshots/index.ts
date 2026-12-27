import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_AGE_MS = 15 * 60 * 1000;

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

async function removeWithRetry(
  admin: ReturnType<typeof createClient>,
  paths: string[],
): Promise<number> {
  if (!paths.length) return 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await admin.storage.from('order-screenshots').remove(paths);
    if (!error) return paths.length;
    console.error('cleanup-order-screenshots remove', (error.message || '').slice(0, 180));
  }
  return 0;
}

async function listOldPaths(admin: ReturnType<typeof createClient>): Promise<string[]> {
  const cutoff = Date.now() - MAX_AGE_MS;
  const paths: string[] = [];
  const { data: folders, error } = await admin.storage.from('order-screenshots').list('', { limit: 1000 });
  if (error) throw error;
  for (const folder of folders || []) {
    const prefix = folder.name;
    if (!prefix) continue;
    const { data: files, error: listErr } = await admin.storage.from('order-screenshots').list(prefix, { limit: 1000 });
    if (listErr) {
      console.error('cleanup-order-screenshots list', (listErr.message || '').slice(0, 180));
      continue;
    }
    for (const file of files || []) {
      if (!file.name || file.name.endsWith('/')) continue;
      const created = Date.parse(file.created_at || file.updated_at || '') || 0;
      if (created && created < cutoff) paths.push(prefix + '/' + file.name);
    }
  }
  return paths;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const header = req.headers.get('Authorization') || '';
    const jwt = header.replace(/^Bearer\s+/i, '');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData.user) return json({ ok: false, message: 'Sign in first.' }, 401);
    const paths = await listOldPaths(admin);
    const deleted = await removeWithRetry(admin, paths);
    return json({ ok: true, deleted, remaining_candidates: paths.length - deleted });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('cleanup-order-screenshots', detail.slice(0, 180));
    return json({ ok: false, message: 'Could not clean old screenshots.' }, 500);
  }
});
