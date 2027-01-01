# Phase 0 deploy checklist

## 1. Database

Migration [`supabase/migrations/20261231120000_phase0_assessment_module.sql`](../supabase/migrations/20261231120000_phase0_assessment_module.sql) defines the assessment module. Apply on dev (already applied via dashboard if you use the same project).

## 2. Edge functions

Deploy from repo root (Supabase CLI):

```bash
supabase functions deploy assessment-public --project-ref igfzsivcupfcigzrmltw
supabase functions deploy submit-assessment --project-ref igfzsivcupfcigzrmltw
```

Both allow `OPTIONS` + `GET`/`POST` with anon key. No JWT required for prospects.

## 3. Build frontends

```bash
cd apps/assess && npm install && npm run build
cd ../ibo && npm install && npm run build
```

## 4. Configure share URL (IBO app)

Edit [`apps/ibo/public/config.js`](../apps/ibo/public/config.js) before production build:

```javascript
assessmentShareBase: 'https://wellness-check.YOUR-GROK-HOST'
```

Prospect links look like: `{assessmentShareBase}/r/{token}` or `{assessmentShareBase}/#/r/{token}` on static hosts.

Set the same base in assess hosting so `/#/r/TOKEN` resolves.

## 5. Google OAuth

In Supabase Auth → URL configuration, add redirect URLs for:

- IBO app origin (Grok slug or localhost:5174)
- Existing legacy app if still used

## 6. Grok publish (recommended)

- **Assess:** `apps/assess` — **public** visibility.
- **IBO:** `apps/ibo` — **public** Grok app URL; IBO login remains **Supabase Google** inside the app.

## 7. Smoke test

1. Sign in to IBO app → complete onboarding → copy assessment link.
2. Open link in private browser → complete questionnaire → contact gate → results.
3. Confirm lead appears in IBO Leads with persona badge.