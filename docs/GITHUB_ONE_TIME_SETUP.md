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

## Step 2 — Protect `main` (branch ruleset)

GitHub uses **rulesets** (not the old “Add classic branch protection rule” screen). Start here:

[Create new branch ruleset](https://github.com/mckinleycundiff/customercircle/settings/rules/new?target=branch&enforcement=active)

If you already opened the form with **enforcement=disabled**, change **Enforcement status** to **Active** before you save — a disabled ruleset does nothing.

### A. Ruleset identity

1. **Ruleset name:** `Protect main` (any label is fine).
2. **Enforcement status:** **Active**.

### B. Target branches

Under **Target branches** → **Add target** → **Include by pattern** (or “Branch name pattern”):

1. Pattern: `main`  
   — or choose **Default branch** if that option is offered and your default is `main`.

Leave **Exclude** empty unless you have a reason to skip a branch.

### C. Branch rules (expand each section you enable)

Turn **on** these rules in the list (exact labels may vary slightly):

#### 1. Restrict deletions

Prevents deleting `main` by accident.

#### 2. Require a pull request before merging

Open its **sub-options**:

| Setting | Recommended for you |
|--------|----------------------|
| **Required approving review count** | `0` if you are the only collaborator (you cannot approve your own PR). Use `1` if you have a second reviewer. |
| **Dismiss stale pull request approvals when new commits are pushed** | On (optional) |
| **Require approval of the most recent reviewable push** | On if you use reviewers |
| **Require conversation resolution before merging** | Optional |
| **Allowed merge methods** | Leave default (merge / squash / rebase as you prefer) |

Prod approval still happens in Step 4 via the **`production`** environment.

#### 3. Require status checks to pass

Open **sub-options**:

1. Turn on **Require branches to be up to date before merging** (wording: “strict” / up to date — keeps PR synced with `main` before merge).
2. GitHub often shows **only “manual add”** (no searchable list) until checks have run on `main`. That is normal. Use **one** of these:

   **Option A — one check (easiest after next CI run on `main`):**  
   Manual add exactly: `CI`  
   (Aggregate job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs after both app builds.)

   **Option B — two checks (works today on `main`):**  
   Manual add **each** name exactly (case and spaces matter):

   - `Build assess`
   - `Build ibo`

   Confirm names on the [merge commit checks](https://github.com/mckinleycundiff/customercircle/commit/01df9100fda714f5d164c4a2567cdd19e00686ed) → green ✓ → open **Details** on the **CI** workflow run.

   **Option C — workflow rule (no typing check names):**  
   If your ruleset has **Require workflows to pass before merging** (separate from status checks), add workflow **CI** (file `.github/workflows/ci.yml`). You can use this **instead of** Option A/B, not in addition.

3. Do **not** require every check in the repo unless you intend to (e.g. **build** / **deploy** from GitHub Pages are unrelated to Phase 0 apps).

#### 4. Block force pushes (recommended)

Stops rewriting `main` history with `git push --force`.

### D. Bypass list (optional)

**Bypass list** → leave empty for strongest protection, or add only a machine account you trust. Do not add yourself if you want the rules to always apply.

### E. Save

Click **Create** or **Save changes** at the bottom.

### Verify

1. Open [Rulesets](https://github.com/mckinleycundiff/customercircle/settings/rules) — **Protect main** should show **Active** and target `main`.
2. Optional: open a tiny docs-only PR; merge should stay blocked until **Build assess** and **Build ibo** are green.

---

## Step 3 — Grok Build (dev vs prod)

**Dev / QA (unchanged):**

- [customercircle-dev.apps.grok.bot](https://customercircle-dev.apps.grok.bot) — keep **Auto-Publish ON**.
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