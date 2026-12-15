
create table public.shared_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 100000),
  kind text not null check (kind in ('text', 'link')),
  created_at timestamptz not null default now()
);
create index shared_items_user_created_idx on public.shared_items(user_id, created_at desc);
alter table public.shared_items enable row level security;
revoke all on public.shared_items from anon;
grant select, insert, delete on public.shared_items to authenticated;
create policy "Read own items" on public.shared_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own items" on public.shared_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete own items" on public.shared_items for delete to authenticated using ((select auth.uid()) = user_id);
alter publication supabase_realtime add table public.shared_items;
