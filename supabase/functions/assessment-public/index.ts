import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET') return json({ message: 'Method not allowed' }, 405);

  const url = new URL(req.url);
  const token = url.searchParams.get('token')?.trim();
  if (!token) return json({ message: 'Missing token', code: 'bad_request' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());

  const { data: profile, error: pErr } = await admin
    .from('profiles')
    .select('id, first_name, last_name, photo_url, assessment_public_token, default_assessment_type_id')
    .eq('assessment_public_token', token)
    .maybeSingle();

  if (pErr || !profile) return json({ message: 'Link not found', code: 'not_found' }, 404);

  let typeId = profile.default_assessment_type_id;
  if (!typeId) {
    const { data: t } = await admin.from('assessment_types').select('id').eq('slug', 'health_interest').single();
    typeId = t?.id;
  }
  if (!typeId) return json({ message: 'Assessment not configured', code: 'config' }, 503);

  const { data: version, error: vErr } = await admin
    .from('assessment_versions')
    .select('id, version_number, questions_json, assessment_type_id')
    .eq('assessment_type_id', typeId)
    .eq('is_active', true)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (vErr || !version) return json({ message: 'Assessment version not found', code: 'config' }, 503);

  const first = (profile.first_name || '').trim();
  const last = (profile.last_name || '').trim();
  const display =
    first ? `${first}${last ? ' ' + last.charAt(0).toUpperCase() + '.' : ''}` : 'Your wellness guide';

  return json({
    ibo: {
      display_name: display,
      photo_url: profile.photo_url || null,
    },
    assessment: {
      version_id: version.id,
      version_number: version.version_number,
      questions: version.questions_json,
    },
  });
});