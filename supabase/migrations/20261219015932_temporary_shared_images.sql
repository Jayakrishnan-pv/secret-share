-- Temporary images for the shared inbox.
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table public.shared_items add column expires_at timestamptz;
alter table public.shared_items drop constraint shared_items_kind_check;
alter table public.shared_items add constraint shared_items_kind_check
  check (kind in ('text', 'link', 'image'));

create function public.set_shared_image_expiry() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.kind = 'image' then
    if new.content !~ ('^' || new.user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](png|jpg|webp|gif)$') then
      raise exception 'Invalid image path';
    end if;
    new.created_at := now();
    new.expires_at := new.created_at + interval '1 hour';
  else
    new.expires_at := null;
  end if;
  return new;
end;
$$;
create trigger set_shared_image_expiry before insert on public.shared_items
for each row execute function public.set_shared_image_expiry();
revoke all on function public.set_shared_image_expiry() from public;

drop policy "Read own items" on public.shared_items;
create policy "Read own items" on public.shared_items for select to authenticated
using ((select auth.uid()) = user_id and (expires_at is null or expires_at > now()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shared-images', 'shared-images', false, 10485760,
  array['image/jpeg','image/png','image/webp','image/gif']);

create policy "Upload reserved shared image" on storage.objects for insert to authenticated
with check (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and i.content = storage.objects.name and i.expires_at > now()
));
create policy "Read active shared image" on storage.objects for select to authenticated
using (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and i.content = storage.objects.name and i.expires_at > now()
));
create policy "Delete active shared image" on storage.objects for delete to authenticated
using (bucket_id = 'shared-images' and exists (
  select 1 from public.shared_items i where i.user_id = (select auth.uid())
  and i.kind = 'image' and i.content = storage.objects.name and i.expires_at > now()
));

-- The scheduled worker authenticates with a randomly generated secret in Vault.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,
  'shared_image_cleanup_token', 'Shared image cleanup worker token');
create function public.verify_shared_image_cleanup_token(token text) returns boolean
language sql security definer set search_path = '' as $$
  select exists(select 1 from vault.decrypted_secrets
    where name = 'shared_image_cleanup_token' and decrypted_secret = token);
$$;
revoke all on function public.verify_shared_image_cleanup_token(text) from public, anon, authenticated;
grant execute on function public.verify_shared_image_cleanup_token(text) to service_role;

select cron.schedule('shared-image-cleanup', '* * * * *', $job$
  select net.http_post(
    url := 'https://uyycwkrxkspkshmomezg.supabase.co/functions/v1/cleanup-shared-images',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cleanup-token', (select decrypted_secret from vault.decrypted_secrets
        where name = 'shared_image_cleanup_token')),
    body := '{}'::jsonb
  );
$job$);
