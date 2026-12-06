-- Private bucket for Amway order screenshots. The app uploads a JPEG, then
-- extract-orders is called with a tiny JSON { path } so the Edge gateway
-- does not 502 on a data-URL body. Paste into the SQL editor if needed.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-screenshots',
  'order-screenshots',
  false,
  524288,
  array['image/jpeg']::text[]
)
on conflict (id) do nothing;

drop policy if exists order_screenshots_insert_own on storage.objects;
create policy order_screenshots_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'order-screenshots'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists order_screenshots_select_own on storage.objects;
create policy order_screenshots_select_own
on storage.objects
for select
to authenticated
using (
  bucket_id = 'order-screenshots'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists order_screenshots_delete_own on storage.objects;
create policy order_screenshots_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'order-screenshots'
  and split_part(name, '/', 1) = auth.uid()::text
);
