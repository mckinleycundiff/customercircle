import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export type AssessmentNotifyPayload = {
  ownerId: string;
  prospectName: string;
  personaLabel: string;
  isUpdate: boolean;
};

/** Send FCM legacy HTTP when FCM_SERVER_KEY is set; otherwise log for dev. */
async function sendFcmLegacy(serverKey: string, deviceToken: string, title: string, body: string) {
  const res = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: {
      Authorization: `key=${serverKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: deviceToken,
      notification: { title, body },
      data: { type: 'assessment_submission' },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error('FCM send failed', res.status, text.slice(0, 200));
  }
}

export async function notifyAssessmentSubmission(admin: SupabaseClient, payload: AssessmentNotifyPayload) {
  const { ownerId, prospectName, personaLabel, isUpdate } = payload;

  const { data: prof } = await admin
    .from('profiles')
    .select('push_notify_assessment')
    .eq('id', ownerId)
    .maybeSingle();

  if (prof && prof.push_notify_assessment === false) return;

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', ownerId);
  if (!tokens?.length) return;

  const title = isUpdate ? 'Assessment updated' : 'New wellness assessment';
  const body = `${prospectName} · ${personaLabel}`;

  const serverKey = Deno.env.get('FCM_SERVER_KEY');
  if (!serverKey) {
    console.log('push notify skipped (no FCM_SERVER_KEY)', { ownerId, devices: tokens.length, title, body });
    return;
  }

  await Promise.all(tokens.map((row) => sendFcmLegacy(serverKey, row.token, title, body)));
}