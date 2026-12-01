-- Mutawif One — Sprint 6 schema: accounts, Family Journeys, invitations, synced records.
-- Security model (Master Instruction 9.5, 15.4):
--   * Row Level Security on every table, deny by default.
--   * Journey data is visible only to current members; a removed member loses access immediately.
--   * Only the Journey Owner manages membership, invitations and deletion.
--   * Invitation tokens are random, single-use, expiring, revocable; only their SHA-256 hash is stored.
--   * Writes go through push_record(), which refuses to overwrite a newer version (no silent overwrite).
-- No service-role key is ever needed by the app.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tables
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);

create table public.journeys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text check (char_length(title) <= 80),
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.journey_members (
  journey_id uuid not null references public.journeys (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (journey_id, user_id)
);
create index journey_members_user_idx on public.journey_members (user_id);

create table public.journey_invitations (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys (id) on delete cascade,
  token_hash text not null unique,
  invited_email text check (invited_email is null or char_length(invited_email) <= 254),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index journey_invitations_journey_idx on public.journey_invitations (journey_id);

-- Shared journey records: flights, hotels, itinerary, checklist, places.
create table public.journey_records (
  id uuid primary key,
  journey_id uuid not null references public.journeys (id) on delete cascade,
  table_name text not null check (table_name in ('flights', 'hotels', 'itinerary', 'checklist', 'places')),
  data jsonb not null,
  version integer not null check (version >= 1),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index journey_records_journey_idx on public.journey_records (journey_id, table_name);

-- Personal records never shared with family (emergency contacts).
create table public.personal_records (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  table_name text not null check (table_name in ('contacts')),
  data jsonb not null,
  version integer not null check (version >= 1),
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);
create index personal_records_user_idx on public.personal_records (user_id);

-- ---------------------------------------------------------------- helpers
-- security definer so policies can check membership without recursive RLS.
create function public.is_journey_member(j uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.journey_members m where m.journey_id = j and m.user_id = auth.uid());
$$;

create function public.is_journey_owner(j uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.journey_members m where m.journey_id = j and m.user_id = auth.uid() and m.role = 'owner');
$$;

create function public.shares_journey_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.journey_members a join public.journey_members b on a.journey_id = b.journey_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- The creator of a journey becomes its owner member automatically.
create function public.add_owner_membership() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.journey_members (journey_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;
create trigger journeys_add_owner after insert on public.journeys
  for each row execute function public.add_owner_membership();

-- Ownership cannot be changed by an update; version/updated_* are maintained by the server.
create function public.journeys_before_update() returns trigger
language plpgsql as $$
begin
  if new.owner_id <> old.owner_id then raise exception 'owner cannot be changed'; end if;
  new.version := old.version + 1;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
create trigger journeys_before_update before update on public.journeys
  for each row execute function public.journeys_before_update();

-- ---------------------------------------------------------------- row level security
alter table public.profiles enable row level security;
alter table public.journeys enable row level security;
alter table public.journey_members enable row level security;
alter table public.journey_invitations enable row level security;
alter table public.journey_records enable row level security;
alter table public.personal_records enable row level security;

-- profiles: your own; names of people you share a journey with.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_journey_with(id));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- journeys: members read and edit (collaborative); you can only create journeys you own; only the owner deletes.
create policy journeys_select on public.journeys for select to authenticated using (public.is_journey_member(id));
create policy journeys_insert on public.journeys for insert to authenticated with check (owner_id = auth.uid());
create policy journeys_update on public.journeys for update to authenticated
  using (public.is_journey_member(id)) with check (public.is_journey_member(id));
create policy journeys_delete on public.journeys for delete to authenticated using (public.is_journey_owner(id));

-- members: members see the member list; owner removes anyone except themselves; a member may leave.
-- No insert policy: people join only through accept_invitation() or as owner via the trigger.
create policy members_select on public.journey_members for select to authenticated using (public.is_journey_member(journey_id));
create policy members_delete on public.journey_members for delete to authenticated
  using ((public.is_journey_owner(journey_id) and role <> 'owner') or (user_id = auth.uid() and role <> 'owner'));

-- invitations: only the journey owner sees and revokes; creation goes through create_invitation().
create policy invitations_select on public.journey_invitations for select to authenticated using (public.is_journey_owner(journey_id));
create policy invitations_update on public.journey_invitations for update to authenticated
  using (public.is_journey_owner(journey_id)) with check (public.is_journey_owner(journey_id));

-- journey records: members read; writes only through push_record(). No delete (soft delete keeps history safe).
create policy records_select on public.journey_records for select to authenticated using (public.is_journey_member(journey_id));

-- personal records: only yourself.
create policy personal_select on public.personal_records for select to authenticated using (user_id = auth.uid());

-- Anonymous visitors get nothing.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------- functions the app calls
-- Create a journey owned by the caller (owner membership is added by the trigger).
create function public.create_journey(p_id uuid, p_title text, p_data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  insert into public.journeys (id, owner_id, title, data, updated_by)
    values (coalesce(p_id, gen_random_uuid()), auth.uid(), p_title, coalesce(p_data, '{}'::jsonb), auth.uid())
    returning id into p_id;
  return p_id;
end;
$$;

-- Create an invitation. Returns the plain token ONCE; only its hash is stored.
create function public.create_invitation(p_journey uuid, p_email text default null, p_hours integer default 72)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_token text;
begin
  if not public.is_journey_owner(p_journey) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_hours < 1 or p_hours > 168 then raise exception 'invalid expiry'; end if;
  v_token := translate(encode(gen_random_bytes(32), 'base64'), '+/=', '-_');
  insert into public.journey_invitations (journey_id, token_hash, invited_email, expires_at)
  values (p_journey, encode(digest(v_token, 'sha256'), 'hex'), lower(nullif(trim(p_email), '')), now() + make_interval(hours => p_hours));
  return v_token;
end;
$$;

-- Accept an invitation: valid, unused, unexpired, unrevoked, email matches if bound. All in one step.
create function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  inv public.journey_invitations;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into inv from public.journey_invitations
    where token_hash = encode(digest(p_token, 'sha256'), 'hex') for update;
  if not found then raise exception 'invitation not found' using errcode = 'P0002'; end if;
  if inv.revoked_at is not null then raise exception 'invitation revoked' using errcode = 'P0001'; end if;
  if inv.used_at is not null then raise exception 'invitation already used' using errcode = 'P0001'; end if;
  if inv.expires_at < now() then raise exception 'invitation expired' using errcode = 'P0001'; end if;
  if inv.invited_email is not null and inv.invited_email <> v_email then
    raise exception 'invitation is for another email' using errcode = '42501';
  end if;
  insert into public.journey_members (journey_id, user_id, role) values (inv.journey_id, auth.uid(), 'member')
    on conflict (journey_id, user_id) do nothing;
  update public.journey_invitations set used_at = now(), used_by = auth.uid() where id = inv.id;
  return inv.journey_id;
end;
$$;

-- Save a shared record. p_base_version = the server version the phone last saw (0 = new).
-- If someone else saved a newer version meanwhile, nothing is overwritten and the server copy is returned.
create function public.push_record(p_table text, p_id uuid, p_journey uuid, p_data jsonb, p_deleted boolean, p_base_version integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cur public.journey_records;
begin
  if not public.is_journey_member(p_journey) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into cur from public.journey_records where id = p_id for update;
  if found then
    if cur.journey_id <> p_journey then raise exception 'not allowed' using errcode = '42501'; end if;
    if cur.version <> p_base_version then
      return jsonb_build_object('status', 'conflict', 'server', to_jsonb(cur));
    end if;
    update public.journey_records
      set data = p_data, deleted = p_deleted, version = cur.version + 1, updated_at = now(), updated_by = auth.uid()
      where id = p_id returning * into cur;
  else
    if p_base_version <> 0 then return jsonb_build_object('status', 'conflict', 'server', null); end if;
    insert into public.journey_records (id, journey_id, table_name, data, version, deleted)
      values (p_id, p_journey, p_table, p_data, 1, p_deleted) returning * into cur;
  end if;
  return jsonb_build_object('status', 'ok', 'version', cur.version);
end;
$$;

create function public.push_personal_record(p_table text, p_id uuid, p_data jsonb, p_deleted boolean, p_base_version integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cur public.personal_records;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into cur from public.personal_records where id = p_id for update;
  if found then
    if cur.user_id <> auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
    if cur.version <> p_base_version then return jsonb_build_object('status', 'conflict', 'server', to_jsonb(cur)); end if;
    update public.personal_records set data = p_data, deleted = p_deleted, version = cur.version + 1, updated_at = now()
      where id = p_id returning * into cur;
  else
    if p_base_version <> 0 then return jsonb_build_object('status', 'conflict', 'server', null); end if;
    insert into public.personal_records (id, user_id, table_name, data, version, deleted)
      values (p_id, auth.uid(), p_table, p_data, 1, p_deleted) returning * into cur;
  end if;
  return jsonb_build_object('status', 'ok', 'version', cur.version);
end;
$$;

-- Only signed-in users may call these; anonymous visitors cannot.
revoke execute on function public.create_journey(uuid, text, jsonb) from public, anon;
grant execute on function public.create_journey(uuid, text, jsonb) to authenticated;
revoke execute on function public.create_invitation(uuid, text, integer) from public, anon;
revoke execute on function public.accept_invitation(text) from public, anon;
revoke execute on function public.push_record(text, uuid, uuid, jsonb, boolean, integer) from public, anon;
revoke execute on function public.push_personal_record(text, uuid, jsonb, boolean, integer) from public, anon;
grant execute on function public.create_invitation(uuid, text, integer) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.push_record(text, uuid, uuid, jsonb, boolean, integer) to authenticated;
grant execute on function public.push_personal_record(text, uuid, jsonb, boolean, integer) to authenticated;
