/** Upsert FCM / device token for the signed-in IBO (RLS on push_tokens). */
export async function savePushToken(sb, userId, { platform, token, deviceLabel }) {
  const t = token?.trim();
  if (!t) throw new Error('Token is required.');
  const plat = platform || 'android';
  const { error } = await sb.from('push_tokens').upsert(
    {
      user_id: userId,
      platform: plat,
      token: t,
      device_label: deviceLabel || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,token' },
  );
  if (error) throw error;
}

export async function setPushNotifyAssessment(sb, userId, enabled) {
  const { error } = await sb.from('profiles').update({ push_notify_assessment: !!enabled }).eq('id', userId);
  if (error) throw error;
}