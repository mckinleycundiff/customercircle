# App versioning

## What users see

Both Grok apps show a fixed footer label, e.g. **`v1.0.0`**, built from **`package.json` `version`**.

| App | File |
|-----|------|
| IBO console | `apps/ibo/package.json` |
| Wellness assess | `apps/assess/package.json` |

**Lockstep:** keep the **same `version`** in both files on every bump.

## Semver meaning

- **Major** — breaking change (auth, link format, removed flows).
- **Minor** — new user-visible capability (notifications, new lead fields).
- **Patch** — fixes and small UX/copy.

Bump on **production releases** (after dev QA), not every merge to `main`.

Questionnaire content uses **database** `assessment_versions.version_number` — separate from the app footer.

## Dev QA build id

On **non-production** (`CC_CONFIG.env !== 'production'`), the footer also shows a build id:

`v1.0.0 · PR35`

| Source | When |
|--------|------|
| `VITE_CC_BUILD_ID` | Set in CI on pull requests (`PR{n}`). |
| Merge commit | Grok / local builds: `git log -1` subject `Merge pull request #n`. |
| Git SHA | Fallback when no PR is detected. |

Build helper lives in each app folder (`apps/ibo/vite-build-label.mjs`, same in `assess`) so Grok publish bundles it.

Prod shows **version only** (no PR/SHA).

## Release checklist

1. Bump `version` in **both** `apps/ibo/package.json` and `apps/assess/package.json`.
2. Merge → dev auto-publish → smoke test dev slugs.
3. Production release gate → prod Grok publish.