# Phase 0 → Production checklist

**Process:** Dev QA uses auto-publish on Grok; production uses approvals and manual publish. See [DEPLOYMENT_ENVIRONMENTS.md](./DEPLOYMENT_ENVIRONMENTS.md).

Dev is working at **wellness-check** + **customercircle** on Grok Build with project `igfzsivcupfcigzrmltw`.

**Production Supabase (live):** `CustomerCircle Production` — project ref **`ntaxjovmhubxmhhvwlrv`**, region `us-east-2`.  
Phase 0 schema, `profile-photos` bucket, and edge functions `assessment-public` + `submit-assessment` are deployed.

## 1. Production Supabase (remaining dashboard steps)

1. ~~New project~~ — created.
2. ~~Phase 0 SQL~~ — applied via bootstrap + assessment migrations (see `20260101000000_*`, `20261231120000_*`, `20261231180000_*`).
3. Deploy edge functions: `assessment-public`, `submit-assessment` (and any legacy functions you still use).
4. Auth → Google provider + redirect URLs for production IBO app URL.
5. Auth → Site URL / redirect URLs include production Grok hosts.

## 2. Production app config

In **both** [`apps/assess/public/config.js`](../apps/assess/public/config.js) and [`apps/ibo/public/config.js`](../apps/ibo/public/config.js) (or build-time env):

```javascript
window.CC_CONFIG = {
  env: 'production',
  label: 'Production',
  projectRef: 'YOUR_PROD_REF',
  supabaseUrl: 'https://YOUR_PROD_REF.supabase.co',
  supabaseAnonKey: 'YOUR_PROD_ANON_KEY',
  assessmentShareBase: 'https://wellness-check.apps.grok.bot', // or prod assess slug
};
```

Use separate Grok apps or republish the same slugs pointed at prod config—your choice.

## 3. Republish Grok apps

After config changes: rebuild (`npm run build` in each app folder), commit, push, **republish** in Grok Build so production bundles pick up changes.

## 4. Smoke test

Same as Phase 0: IBO onboarding (including photo), copy link, complete assessment, verify lead + answers in IBO app.