# Phase 1 — Notify & engage

**Goal:** IBOs get timely alerts when prospects complete (or re-take) an assessment.

See also [VERSIONING.md](./VERSIONING.md).

## Done

- [x] DEV banner + semver footer (`package.json`, lockstep ibo + assess).
- [x] Dev QA build id (`v1.0.0 · PR35`) — see VERSIONING.md.
- [x] `push_tokens` table + `profiles.push_notify_assessment` (migration `20260103200000_phase1_push_tokens.sql`).
- [x] IBO **Notifications** card: opt-in toggle + dev FCM test token field.
- [x] `submit-assessment` calls shared `notifyAssessmentSubmission` (FCM when configured).

## Configure FCM (dev / prod)

1. Create a Firebase project → Cloud Messaging → **Server key** (legacy) or migrate to HTTP v1 later.
2. In Supabase project → Edge Functions → Secrets: `FCM_SERVER_KEY`.
3. Redeploy `submit-assessment`.
4. On dev IBO, expand **Dev QA — register FCM test token**, paste an Android/FCM token, complete a test assessment.

Without `FCM_SERVER_KEY`, submissions still work; the function logs `push notify skipped`.

## Next

### 1.1 — Capacitor Android shell
- `apps/ibo` wrapped with Capacitor; `@capacitor/push-notifications` registers token → `push_tokens` via same client upsert.

### 1.2 — Production hardening
- FCM HTTP v1 + service account secret.
- Token cleanup on invalid FCM responses.

### 1.3 — Reminders
- Scheduled follow-ups by persona (later).

## Environments

| App | Dev | Prod |
|-----|-----|------|
| IBO | customercircle-dev | customercircle |
| Assess | wellness-check-dev | wellness-check |