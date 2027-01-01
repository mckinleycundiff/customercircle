import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  PERSONA_INSIGHTS,
  PERSONA_LABELS,
  formatAnswersForDisplay,
  scoreAssessment,
  type Question,
} from '../_shared/assessment-score.ts';
import { notifyAssessmentSubmission } from '../_shared/push-notify.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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

function normEmail(e: string) {
  return e.trim().toLowerCase();
}

function normPhone(p: string) {
  return p.replace(/\D/g, '');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ message: 'Method not allowed' }, 405);

  let body: {
    token?: string;
    version_id?: string;
    answers?: Record<string, unknown>;
    contact?: { first_name?: string; last_name?: string; phone?: string; email?: string };
  };
  try {
    body = await req.json();
  } catch {
    return json({ message: 'Invalid JSON', code: 'bad_request' }, 400);
  }

  const token = body.token?.trim();
  const versionId = body.version_id?.trim();
  const answers = body.answers;
  const contact = body.contact;

  if (!token || !versionId || !answers || typeof answers !== 'object') {
    return json({ message: 'Missing token, version_id, or answers', code: 'bad_request' }, 400);
  }

  const firstName = (contact?.first_name || '').trim();
  const email = (contact?.email || '').trim();
  const phone = (contact?.phone || '').trim();
  if (!firstName || (!email && !phone)) {
    return json({ message: 'First name and phone or email required', code: 'bad_contact' }, 400);
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());

  const { data: profile } = await admin
    .from('profiles')
    .select('id, first_name, last_name')
    .eq('assessment_public_token', token)
    .maybeSingle();

  if (!profile) return json({ message: 'Link not found', code: 'not_found' }, 404);

  const ownerId = profile.id;

  const { data: version } = await admin
    .from('assessment_versions')
    .select('id, questions_json, scoring_json')
    .eq('id', versionId)
    .eq('is_active', true)
    .maybeSingle();

  if (!version) return json({ message: 'Invalid assessment version', code: 'bad_version' }, 400);

  const questions = version.questions_json as Question[];
  const scoringJson = (version.scoring_json || {}) as { supplement_cap_q3?: number; normalize_max_raw?: number };
  const { persona, dimension_scores_json } = scoreAssessment(questions, answers as Record<string, string | string[]>, scoringJson);

  const { data: existingCustomers } = await admin
    .from('customers')
    .select('id, email, phone')
    .eq('user_id', ownerId);

  let customerId: string | null = null;
  let isUpdate = false;
  const ne = email ? normEmail(email) : '';
  const np = phone ? normPhone(phone) : '';

  for (const c of existingCustomers || []) {
    const ce = c.email ? normEmail(c.email) : '';
    const cp = c.phone ? normPhone(c.phone) : '';
    if ((ne && ce && ne === ce) || (np && cp && np === cp)) {
      customerId = c.id;
      isUpdate = true;
      break;
    }
  }

  const fullName = [firstName, (contact?.last_name || '').trim()].filter(Boolean).join(' ');

  if (!customerId) {
    const { data: inserted, error: insErr } = await admin
      .from('customers')
      .insert({
        user_id: ownerId,
        name: fullName,
        email: email || '',
        phone: phone || '',
        customer_type: 'prospect',
        source: 'assessment',
        latest_persona: persona,
        created_at: new Date().toISOString(),
      })
      .select('id')
      .single();
    if (insErr || !inserted) {
      console.error('insert customer', insErr);
      return json({ message: 'Could not save prospect', code: 'server' }, 500);
    }
    customerId = inserted.id;
  } else {
    await admin
      .from('customers')
      .update({
        name: fullName,
        email: email || undefined,
        phone: phone || undefined,
        latest_persona: persona,
        source: 'assessment',
      })
      .eq('id', customerId);
  }

  const { data: sub, error: subErr } = await admin
    .from('assessment_submissions')
    .insert({
      owner_id: ownerId,
      customer_id: customerId,
      assessment_version_id: versionId,
      answers_json: answers,
      dimension_scores_json,
      persona,
      is_update: isUpdate,
    })
    .select('id')
    .single();

  if (subErr || !sub) {
    console.error('insert submission', subErr);
    return json({ message: 'Could not save assessment', code: 'server' }, 500);
  }

  await admin
    .from('customers')
    .update({ latest_assessment_submission_id: sub.id })
    .eq('id', customerId);

  const iboName =
    profile.first_name?.trim() ||
    'Your guide';

  const answer_summary = formatAnswersForDisplay(
    questions as { id: string; type: string; prompt: string; options?: { id: string; label: string }[] }[],
    answers as Record<string, unknown>,
  );

  try {
    await notifyAssessmentSubmission(admin, {
      ownerId,
      prospectName: firstName,
      personaLabel: PERSONA_LABELS[persona],
      isUpdate,
    });
  } catch (e) {
    console.error('push notify error', e);
  }

  return json({
    persona,
    persona_label: PERSONA_LABELS[persona],
    insight: PERSONA_INSIGHTS[persona].replace(/\{IBO First L\.\}/g, iboName).replace(/Your guide/g, iboName),
    dimensions: dimension_scores_json,
    answer_summary,
    submission_id: sub.id,
    is_update: isUpdate,
  });
});