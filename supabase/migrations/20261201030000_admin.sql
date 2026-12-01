-- Mutawif One — Sprint 8: Owner-only administration (Master Instruction 12).
-- * Admins are listed in admin_users. Rows are added ONLY by the Owner running SQL in the Supabase
--   dashboard (no app path, no hidden accounts). Admin actions also require 2-step sign-in (MFA, aal2).
-- * Content is published as numbered versions; the app always uses the newest PUBLISHED version,
--   so retracting a version rolls everyone back to the previous one.
-- * The emergency directory shows only Owner-approved entries with source and verification date.
-- * Feedback can be sent by anyone (also guests); only admins can read it.
-- * Every admin change is written to an append-only audit log.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
-- No policies: nobody can read or change this table through the API.

-- True only for an admin who signed in with a second factor (authenticator app).
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- Lets the admin app show the right message (admin but MFA missing vs. not an admin at all).
create function public.admin_status() returns text
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then 'signed-out'
    when not exists (select 1 from public.admin_users where user_id = auth.uid()) then 'not-admin'
    when coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then 'needs-mfa'
    else 'ok' end;
$$;

-- ---------------------------------------------------------------- audit log (append-only)
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  action text not null,
  target text,
  detail jsonb
);
alter table public.audit_log enable row level security;
create policy audit_select on public.audit_log for select to authenticated using (public.is_admin());

create function public.write_audit(p_action text, p_target text, p_detail jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.audit_log (action, target, detail) values (p_action, p_target, p_detail);
$$;
revoke execute on function public.write_audit(text, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- content: draft + published versions
create table public.content_draft (
  id integer primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.content_draft enable row level security;
create policy draft_select on public.content_draft for select to authenticated using (public.is_admin());

create table public.content_versions (
  version integer primary key,
  data jsonb not null,
  status text not null default 'published' check (status in ('published', 'retracted')),
  note text check (char_length(note) <= 500),
  published_at timestamptz not null default now(),
  published_by uuid default auth.uid(),
  retracted_at timestamptz
);
alter table public.content_versions enable row level security;
-- Everyone (also guests) may read published content; admins see everything.
create policy versions_public on public.content_versions for select to anon, authenticated
  using (status = 'published' or public.is_admin());

create function public.save_content_draft(p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.content_draft (id, data, updated_at, updated_by) values (1, p_data, now(), auth.uid())
    on conflict (id) do update set data = excluded.data, updated_at = now(), updated_by = auth.uid();
  perform public.write_audit('content.save_draft', null, jsonb_build_object('guide', jsonb_array_length(p_data -> 'guide'), 'doa', jsonb_array_length(p_data -> 'doa')));
end;
$$;

-- Publishes the draft as the next version number. Approved items must carry a full review record
-- and a source (the app also checks this and refuses broken packs).
create function public.publish_content(p_note text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  d jsonb;
  v integer;
  bad integer;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select data into d from public.content_draft where id = 1;
  if d is null then raise exception 'no draft to publish'; end if;
  select count(*) into bad from (
    select x from jsonb_array_elements(coalesce(d -> 'guide', '[]'::jsonb)) x
    union all select x from jsonb_array_elements(coalesce(d -> 'doa', '[]'::jsonb)) x
  ) items
  where x ->> 'status' = 'approved'
    and (coalesce(x -> 'review' ->> 'reviewer', '') = '' or coalesce(x -> 'review' ->> 'reviewDate', '') = ''
         or coalesce(x -> 'review' ->> 'approvedBy', '') = '' or coalesce(x -> 'review' ->> 'approvalDate', '') = ''
         or jsonb_array_length(coalesce(x -> 'sources', '[]'::jsonb)) = 0);
  if bad > 0 then raise exception '% approved item(s) without full review record or source', bad; end if;
  -- numbering starts at 101 so published versions are always newer than the content built into the app
  select coalesce(max(version), 100) + 1 into v from public.content_versions;
  insert into public.content_versions (version, data, note)
    values (v, jsonb_set(jsonb_set(d, '{version}', to_jsonb(v)), '{publishedAt}', to_jsonb(to_char(now(), 'YYYY-MM-DD'))), p_note);
  perform public.write_audit('content.publish', v::text, jsonb_build_object('note', p_note));
  return v;
end;
$$;

-- Retract a published version (e.g. an error was found). Phones go back to the previous published one.
create function public.retract_content(p_version integer, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.content_versions set status = 'retracted', retracted_at = now() where version = p_version and status = 'published';
  if not found then raise exception 'version not found or already retracted'; end if;
  perform public.write_audit('content.retract', p_version::text, jsonb_build_object('reason', p_reason));
end;
$$;

-- ---------------------------------------------------------------- emergency directory
create table public.emergency_entries (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('emergency', 'hospital', 'clinic', 'embassy', 'police', 'other')),
  city text not null check (city in ('makkah', 'madinah', 'jeddah', 'saudi', 'malaysia', 'other')),
  name_ms text not null check (char_length(name_ms) between 1 and 120),
  name_en text not null check (char_length(name_en) between 1 and 120),
  phone text check (char_length(phone) <= 40),
  address text check (char_length(address) <= 300),
  note_ms text check (char_length(note_ms) <= 500),
  note_en text check (char_length(note_en) <= 500),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  source text not null check (char_length(source) between 3 and 300),
  verified_on date not null,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  sort_order integer not null default 100,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.emergency_entries enable row level security;
create policy emergency_public on public.emergency_entries for select to anon, authenticated
  using (status = 'approved' or public.is_admin());
create policy emergency_admin_insert on public.emergency_entries for insert to authenticated with check (public.is_admin());
create policy emergency_admin_update on public.emergency_entries for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy emergency_admin_delete on public.emergency_entries for delete to authenticated using (public.is_admin());

create function public.audit_emergency() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.write_audit('emergency.delete', old.id::text, jsonb_build_object('name', old.name_en));
    return old;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  perform public.write_audit('emergency.' || lower(tg_op), new.id::text, jsonb_build_object('name', new.name_en, 'status', new.status));
  return new;
end;
$$;
create trigger emergency_audit_ins before insert on public.emergency_entries for each row execute function public.audit_emergency();
create trigger emergency_audit_upd before update on public.emergency_entries for each row execute function public.audit_emergency();
create trigger emergency_audit_del before delete on public.emergency_entries for each row execute function public.audit_emergency();

-- ---------------------------------------------------------------- feedback
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  category text not null check (category in ('bug', 'feature', 'incorrect', 'general')),
  message text not null check (char_length(message) between 3 and 2000),
  contact text check (char_length(contact) <= 120),
  app_version text check (char_length(app_version) <= 20),
  status text not null default 'new' check (status in ('new', 'in_progress', 'done')),
  admin_note text check (char_length(admin_note) <= 1000),
  created_at timestamptz not null default now()
);
create index feedback_created_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;
create policy feedback_admin_select on public.feedback for select to authenticated using (public.is_admin());
create policy feedback_admin_update on public.feedback for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Anyone may send feedback (guests too); only what they typed is stored, nothing collected automatically.
create function public.submit_feedback(p_category text, p_message text, p_contact text, p_app_version text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  -- simple protection against floods: at most 20 feedback rows per minute in total
  if (select count(*) from public.feedback where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'too many messages, try later';
  end if;
  insert into public.feedback (user_id, category, message, contact, app_version)
    values (auth.uid(), p_category, trim(p_message), nullif(trim(p_contact), ''), p_app_version)
    returning id into v_id;
  return v_id;
end;
$$;

create function public.audit_feedback() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.write_audit('feedback.update', new.id::text, jsonb_build_object('status', new.status));
  return new;
end;
$$;
create trigger feedback_audit after update on public.feedback for each row execute function public.audit_feedback();

-- ---------------------------------------------------------------- app settings
create table public.app_config (
  key text primary key check (key in ('support_whatsapp', 'notice_ms', 'notice_en')),
  value text check (char_length(value) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
create policy config_public on public.app_config for select to anon, authenticated using (true);

create function public.set_config_value(p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.app_config (key, value, updated_at) values (p_key, nullif(trim(p_value), ''), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.write_audit('config.set', p_key, jsonb_build_object('value', p_value));
end;
$$;

-- ---------------------------------------------------------------- health numbers (no personal data)
create function public.admin_health() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'journeys', (select count(*) from public.journeys),
    'records', (select count(*) from public.journey_records),
    'feedback_new', (select count(*) from public.feedback where status = 'new'),
    'sos_24h', (select count(*) from public.sos_alerts where created_at > now() - interval '24 hours'),
    'sharing_now', (select count(*) from public.location_shares where expires_at > now()),
    'database_bytes', pg_database_size(current_database())
  );
end;
$$;

-- ---------------------------------------------------------------- privileges
grant select on public.audit_log, public.content_draft, public.feedback to authenticated;
grant update on public.feedback to authenticated;
grant select on public.content_versions, public.emergency_entries, public.app_config to anon, authenticated;
grant insert, update, delete on public.emergency_entries to authenticated;

revoke execute on function public.save_content_draft(jsonb), public.publish_content(text), public.retract_content(integer, text),
  public.set_config_value(text, text), public.admin_health() from public, anon;
grant execute on function public.save_content_draft(jsonb), public.publish_content(text), public.retract_content(integer, text),
  public.set_config_value(text, text), public.admin_health(), public.admin_status(), public.is_admin() to authenticated;
revoke execute on function public.submit_feedback(text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text) to anon, authenticated;
