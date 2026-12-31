# Supabase SQL

This repository’s committed [`config.js`](../config.js) uses the **development** project (`igfzsivcupfcigzrmltw`). Apply migrations here first; copy to a separate **production** Supabase project when you go live.

Apply [`migrations/20261112000000_shared_circle_read.sql`](migrations/20261112000000_shared_circle_read.sql) in the Supabase SQL editor (or via CLI) so recipients can use **More → Shared with me**.

Apply [`migrations/20261222034604_shared_circle_permissions.sql`](migrations/20261222034604_shared_circle_permissions.sql) so each share is **view only** or **allow logging**. Existing shares become view only. Recipients cannot edit or delete the owner's customers. Anonymous callers cannot read shares or customers.

Apply [`migrations/20261231120000_phase0_assessment_module.sql`](migrations/20261231120000_phase0_assessment_module.sql) for the v3 **Health Interest assessment** module (types, versions, submissions, profile tokens). Then deploy edge functions `assessment-public` and `submit-assessment`. See [`docs/PHASE0_DEPLOY.md`](../docs/PHASE0_DEPLOY.md).

Apply [`migrations/20261123120000_customer_outreach_protocols.sql`](migrations/20261123120000_customer_outreach_protocols.sql) for per-customer outreach protocols and protocol reminders on **Follow up**. If saving a customer (for example toggling **Amway member**) errors with `Could not find the 'outreach_protocol' column`, this migration has not been applied — run that file now, then reload the app. CustomerCircle 2.0.9 still saves the rest of the customer row without that column.

Apply [`migrations/20261205120000_customer_type_amway_membership.sql`](migrations/20261205120000_customer_type_amway_membership.sql) for **customer type** (prospect/customer), **Amway member** fields, membership confirmation/snooze, and `created_at` on customers (Home KPIs).

Apply [`migrations/20261205220000_activity_order_fields.sql`](migrations/20261205220000_activity_order_fields.sql) for **order number**, **amount**, and **PV** on `activities` (Uploads → order screenshots). Apply [`migrations/20261206010000_order_screenshots_bucket.sql`](migrations/20261206010000_order_screenshots_bucket.sql) for the private `order-screenshots` bucket. Deploy (and **redeploy after extract-orders changes**) the `extract-orders` edge function (same `XAI_API_KEY` as interpret / `smooth-function`). The app uploads a JPEG to Storage, then POSTs tiny JSON `{ path }` with the signed-in user's JWT. Confirm `XAI_API_KEY` after redeploy.

Apply [`migrations/20261213140000_find_ibo_require_auth.sql`](migrations/20261213140000_find_ibo_require_auth.sql) so `find_ibo` cannot be called while logged out. The original function body is not in this repo; this file only revokes anonymous execute and, when the live signature is `find_ibo(lookup text)`, wraps it with an `auth.uid()` check. Run it in the SQL editor on dev and on production. If the notice says the function was not found, confirm `public.find_ibo` in the dashboard and run the file again.

Apply [`migrations/20261213140100_grok_usage_quota.sql`](migrations/20261213140100_grok_usage_quota.sql), [`migrations/20261223174000_grok_success_quota.sql`](migrations/20261223174000_grok_success_quota.sql), and [`migrations/20261223180000_grok_photo_success_count.sql`](migrations/20261223180000_grok_photo_success_count.sql) for the per-user daily Grok caps, then **redeploy all three** edge functions: `extract-orders`, `interpret`, and `smooth-function`. The SQL does not take effect in the functions until that redeploy. After the redeploy, Grok calls fail closed until this SQL has been applied. Chat and other non-photo reads allow 15 successful calls per user per day. Photo uploads allow 10 successful reads per user per day. Failed tries do not consume those credits. Each user is capped at 3 failures per day. After a successful chat read the app shows today's chat count out of 15. After a successful photo read it shows today's photo upload count out of 10.

Apply [`migrations/20261227190000_security_fixes.sql`](migrations/20261227190000_security_fixes.sql) and [`migrations/20261227191000_screenshot_cleanup_api.sql`](migrations/20261227191000_screenshot_cleanup_api.sql) for saved-chat sanitizing, reserved Grok credits, unique IBO numbers, server-side share, and lookup rate limits. Then **redeploy** `extract-orders`, `interpret`, `smooth-function`, and `cleanup-order-screenshots`. Chat and photo functions reserve a credit before calling Grok and finish or release it afterward.

Requires existing `customers`, `activities`, and `find_ibo` setup from your original CustomerCircle schema.

See [`docs/ENVIRONMENTS.md`](../docs/ENVIRONMENTS.md).
