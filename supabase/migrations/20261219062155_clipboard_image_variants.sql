-- Clipboard PNG variants inherit the original image's ownership and expiry.
create policy "Upload clipboard PNG" on storage.objects for insert to authenticated
with check (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and storage.objects.name = i.content || '.clipboard.png'
  and i.expires_at > now()
));
create policy "Read clipboard PNG" on storage.objects for select to authenticated
using (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and storage.objects.name = i.content || '.clipboard.png'
  and i.expires_at > now()
));
create policy "Delete clipboard PNG" on storage.objects for delete to authenticated
using (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and storage.objects.name = i.content || '.clipboard.png'
  and i.expires_at > now()
));
