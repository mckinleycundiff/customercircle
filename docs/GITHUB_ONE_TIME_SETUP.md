# GitHub one-time setup (production gates)

Do this once as the repo owner. Estimated time: ~10 minutes.

## Step 0 — Get workflows on `main`

Merge [PR #32](https://github.com/mckinleycundiff/customercircle/pull/32) (or any PR that adds `.github/workflows/production-release.yml`).

After merge, confirm **Actions** shows **Production release gate** alongside **CI**.

---

## Step 1 — Create the `production` environment

1. Open [Repository environments](https://github.com/mckinleycundiff/customercircle/settings/environments).
2. Click **New environment**.
3. Name: `production` (lowercase, exact spelling — the workflow references this name).
4. Click **Configure environment**.
5. Under **Environment protection rules**:
   - Enable **Required reviewers**.
   - Add yourself (and any co-approvers).
   - Optional: **Wait timer** (e.g. 5 minutes) if you want a cooling-off period.
6. Leave **Environment secrets** empty for now (prod Supabase keys stay local / Grok, not in GitHub unless you add them later).
7. Click **Save protection rules**.

---

## Step 2 — Protect `main`

1. Open [Branch protection rules](https://github.com/mckinleycundiff/customercircle/settings/rules) (or **Settings → Branches → Add rule**).
2. Branch name pattern: `main`.
3. Enable:
   - **Require a pull request before merging**
     - **Require approvals**: 1
   - **Require status checks to pass before merging**
     - Search and select: **Build assess** and **Build ibo** (appear after CI has run at least once on a PR).
   - Recommended: **Require branches to be up to date before merging**
   - Recommended: **Do not allow bypassing the above settings**
4. Save.

---

## Step 3 — Grok Build (dev vs prod)

**Dev / QA (unchanged):**

- [customercircle.apps.grok.bot](https://customercircle.apps.grok.bot) — keep **Auto-Publish ON**.
- [wellness-check.apps.grok.bot](https://wellness-check.apps.grok.bot) — same for QA.

**Production (when you create prod apps later):**

- Use **separate Grok app slugs** (or the same slugs with auto-publish **OFF** only on prod — never both auto-publish to prod on every agent push).
- Publish only after Step 4 below.

---

## Step 4 — Dry-run the production gate

1. Open [Actions → Production release gate](https://github.com/mckinleycundiff/customercircle/actions/workflows/production-release.yml).
2. **Run workflow** → branch `main` → check both boxes → **Run workflow**.
3. Wait for **Validate builds** to finish green.
4. **Approve** the pending **production** deployment (email/GitHub notification or Actions run page).
5. Open the **Approve production publish** job log and confirm the checklist text.

This dry-run does **not** publish Grok or touch prod Supabase; it only proves approvals work.

---

## Done

- Day-to-day: PR → CI → review → merge → dev auto-publish for QA.
- Prod cut: dev smoke → **Production release gate** → approve → manual prod config + Grok publish per [DEPLOYMENT_ENVIRONMENTS.md](./DEPLOYMENT_ENVIRONMENTS.md).