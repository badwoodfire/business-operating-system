-- Business OS cloud workspace foundation.
-- Run this migration in the Supabase SQL Editor. All tenant data is protected by RLS.

create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Business',
  currency text not null default 'PKR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'staff', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- One versioned workspace snapshot keeps the existing client data model intact.
-- A NULL data value means the user has not completed their first cloud sync.
create table if not exists public.workspace_data (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  data jsonb,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

create index if not exists workspace_members_user_id_idx on public.workspace_members(user_id);

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace and user_id = auth.uid()
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;

create or replace function public.can_edit_workspace(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace
      and user_id = auth.uid()
      and role in ('owner', 'admin', 'staff')
  );
$;

revoke all on function public.can_edit_workspace(uuid) from public;
grant execute on function public.can_edit_workspace(uuid) to authenticated;

create or replace function public.create_business_os_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workspace_id uuid;
  workspace_name text;
begin
  workspace_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'business_name'), ''), 'My Business');
  insert into public.workspaces(name) values (workspace_name) returning id into new_workspace_id;
  insert into public.workspace_members(workspace_id, user_id, role)
    values (new_workspace_id, new.id, 'owner');
  insert into public.workspace_data(workspace_id, data)
    values (new_workspace_id, null);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_business_os on auth.users;
create trigger on_auth_user_created_business_os
  after insert on auth.users
  for each row execute procedure public.create_business_os_workspace();

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_data enable row level security;

drop policy if exists "Members can read their workspaces" on public.workspaces;
create policy "Members can read their workspaces" on public.workspaces
  for select to authenticated using (public.is_workspace_member(id));

drop policy if exists "Members can read workspace membership" on public.workspace_members;
create policy "Members can read workspace membership" on public.workspace_members
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "Members can read workspace data" on public.workspace_data;
create policy "Members can read workspace data" on public.workspace_data
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "Members can create workspace data" on public.workspace_data;
create policy "Members can create workspace data" on public.workspace_data
  for insert to authenticated with check (public.can_edit_workspace(workspace_id));

drop policy if exists "Members can update workspace data" on public.workspace_data;
create policy "Members can update workspace data" on public.workspace_data
  for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- Membership and workspace records are intentionally not client-writable.
-- Invite/member administration will use a server-side, role-checked function.
