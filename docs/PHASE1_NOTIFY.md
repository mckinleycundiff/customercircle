# Phase 1 — Notify & engage

**Goal:** IBOs get timely alerts when prospects complete (or re-take) an assessment, then reminder/nurture hooks.

## Milestones

### 1.0 (this sprint) — Dev/prod UX
- [x] DEV banner on non-production `config.js` (`env !== 'production'`).
- [x] Subtle `v1.0.0` build label from `package.json` on IBO + assess.

### 1.1 — Device registration (Android-first)
- Capacitor shell for `apps/ibo` (dev track first).
- Firebase Cloud Messaging (FCM) project + `google-services.json`.
- Table `push_tokens` (migration `20260103200000_phase1_push_tokens.sql`).
- IBO UI: “Enable notifications” after sign-in (Android); store token in Supabase.

### 1.2 — New assessment push
- Edge function or DB trigger on `assessment_submissions` insert → queue push to `owner_id`.
- Payload: prospect name + persona (no PII in notification title when device locked).
- Respect: user opt-out flag on `profiles`.

### 1.3 — Reminders (later in Phase 1)
- Follow-up reminders tied to leads (persona-based nurture cadence).
- Web Push (optional) for dev/IBO on desktop; iOS remains limited without App Store build.

## Environments

| App | Dev | Prod |
|-----|-----|------|
| IBO | customercircle-dev | customercircle |
| Assess | wellness-check-dev | wellness-check |

Bump **`version`** in `apps/ibo/package.json` and `apps/assess/package.json` when shipping user-visible releases; Grok prod folders copy from `apps/ibo` / `apps/assess` before publish.

## Not in Phase 1

- Full legacy CRM port from GitHub Pages.
- iOS App Store binary (PWA + Android Capacitor first).