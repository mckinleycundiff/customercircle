# Supabase SQL

This repository’s committed [`config.js`](../config.js) uses the **development** project (`igfzsivcupfcigzrmltw`). Apply migrations here first; copy to a separate **production** Supabase project when you go live.

Apply [`migrations/20261112000000_shared_circle_read.sql`](migrations/20261112000000_shared_circle_read.sql) in the Supabase SQL editor (or via CLI) so recipients can use **More → Shared with me**.

Apply [`migrations/20261123120000_customer_outreach_protocols.sql`](migrations/20261123120000_customer_outreach_protocols.sql) for per-customer outreach protocols and protocol reminders on **Follow up**. If saving a customer (for example toggling **Amway member**) errors with `Could not find the 'outreach_protocol' column`, this migration has not been applied — run that file now, then reload the app. CustomerCircle 2.0.9 still saves the rest of the customer row without that column.

Apply [`migrations/20261205120000_customer_type_amway_membership.sql`](migrations/20261205120000_customer_type_amway_membership.sql) for **customer type** (prospect/customer), **Amway member** fields, membership confirmation/snooze, and `created_at` on customers (Home KPIs).

Apply [`migrations/20261205220000_activity_order_fields.sql`](migrations/20261205220000_activity_order_fields.sql) for **order number**, **amount**, and **PV** on `activities` (Uploads → order screenshots). Apply [`migrations/20261206010000_order_screenshots_bucket.sql`](migrations/20261206010000_order_screenshots_bucket.sql) for the private `order-screenshots` bucket. Deploy (and **redeploy after extract-orders changes**) the `extract-orders` edge function (same `XAI_API_KEY` as interpret / `smooth-function`). The app uploads a JPEG to Storage, then POSTs tiny JSON `{ path }` with the signed-in user's JWT. Confirm `XAI_API_KEY` after redeploy.

Requires existing `customers`, `activities`, and `find_ibo` setup from your original CustomerCircle schema.

See [`docs/ENVIRONMENTS.md`](../docs/ENVIRONMENTS.md).
