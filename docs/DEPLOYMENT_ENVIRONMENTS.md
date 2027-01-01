# Deployment environments: Dev QA vs Production

## Overview

| | **Dev / QA** | **Production** |
|---|--------------|------------------|
| Purpose | Fast iteration, agent auto-publish, internal testing | Real IBOs and prospects |
| Supabase | `igfzsivcupfcigzrmltw` (dev) | Separate prod project |
| App config in repo | `apps/*/public/config.js` (`env: development`) | Local `config.production.js` → swap at publish time (not committed) |
| Grok Build | **wellness-check** (dev assess), **customercircle-dev** (dev IBO) | **wellness-check**, **customercircle** (prod assess + IBO) |
| Publish path | Auto-publish ON for QA | Manual confirm after gates |

Keep **Auto-Publish enabled** only on the **dev** Grok apps used for QA. Production apps should require an explicit **Publish** confirmation in Grok Build.

## Dev / QA workflow (auto-publish)

1. Work on `cursor/*` branches → open PR to `main`.
2. **CI** (`.github/workflows/ci.yml`) builds `apps/assess` and `apps/ibo`.
3. Merge after review when CI is green.
4. Agent or you republish **dev** Grok apps; auto-publish ships commits for QA.

Smoke test on:

- https://wellness-check.apps.grok.bot (assess — rename to `wellness-check-dev` when prod assess ships)
- https://customercircle-dev.apps.grok.bot (IBO)

## Production gates (checks + approvals)

### 1. GitHub: branch ruleset on `main` (one-time setup)

Step-by-step (rulesets UI): **[GITHUB_ONE_TIME_SETUP.md § Step 2](./GITHUB_ONE_TIME_SETUP.md#step-2--protect-main-branch-ruleset)**.

Summary: **Active** ruleset on `main` → require PR → require status checks **Build assess** + **Build ibo** (strict / up to date) → block force pushes.

### 2. GitHub: `production` environment (one-time setup)

**Settings → Environments → New environment** named `production`:

- **Required reviewers**: you (and anyone else who may approve prod)
- Optional: wait timer before deploy

### 3. Run the production release gate

After dev QA looks good and prod Supabase is ready:

1. GitHub → **Actions** → **Production release gate** → **Run workflow**
2. Check both attestation boxes (dev smoke + prod Supabase deployed).
3. **Approve** the `production` environment when prompted.
4. Follow the checklist in the job log (manual Grok publish with prod config).

Validation script (local or CI):

```bash
bash scripts/validate-release.sh
```

### 4. Production Grok publish (manual)

1. Copy `apps/assess/public/config.production.example.js` → `config.production.js` (local only).
2. Copy `apps/ibo/public/config.production.example.js` → `config.production.js`.
3. Fill prod Supabase + **production** assess URL in IBO config.
4. For publish only:

   ```bash
   cp apps/assess/public/config.production.js apps/assess/public/config.js
   cp apps/ibo/public/config.production.js apps/ibo/public/config.js
   bash scripts/validate-release.sh
   ```

5. Publish **production** Grok apps in Grok Build (confirm dialog; auto-publish off).
6. Restore dev `config.js` from git if you changed files locally (`git checkout -- apps/*/public/config.js`).

See also [PRODUCTION_PHASE0.md](./PRODUCTION_PHASE0.md) for Supabase and OAuth setup.

## What we do not automate yet

- Pushing migrations or edge functions to prod Supabase (dashboard or CLI, after approval).
- Grok production publish from CI (no API hook; human confirms in Grok Build).
- Promoting the same slug from dev to prod (use separate prod hosts or turn off auto-publish on prod).