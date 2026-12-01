-- Mutawif One — Sprint 7: temporary family location sharing and in-app family SOS alerts.
-- Master Instruction 10.1–10.8:
--   * Location sharing is opt-in, only to members of the same Family Journey, stoppable any time,
--     expires automatically, and keeps ONLY the latest point (no location history).
--   * SOS alerts carry only name (via profile), type, time, optional consented location, optional message.
-- All writes go through functions; Row Level Security limits reading to journey members.

create table public.location_shares (
  journey_id uuid not null references public.journeys (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  accuracy real check (accuracy >= 0),
  updated_at timestamptz,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (journey_id, user_id)
);

create table public.sos_alerts (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('lost', 'medical', 'assistance', 'documents', 'other')),
  message text check (char_length(message) <= 300),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  accuracy real check (accuracy >= 0),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index sos_alerts_journey_idx on public.sos_alerts (journey_id, created_at desc);

alter table public.location_shares enable row level security;
alter table public.sos_alerts enable row level security;

-- Members see live (unexpired) shares in their journeys only.
create policy shares_select on public.location_shares for select to authenticated
  using (public.is_journey_member(journey_id) and expires_at > now());
-- Members see SOS alerts of their journeys from the last 24 hours.
create policy sos_select on public.sos_alerts for select to authenticated
  using (public.is_journey_member(journey_id) and created_at > now() - interval '24 hours');

grant select on public.location_shares to authenticated;
grant select on public.sos_alerts to authenticated;

-- Start (or restart) sharing for p_minutes (1 minute to 24 hours). Expired shares are removed here,
-- so no old locations are kept even without a scheduled job.
create function public.start_location_sharing(p_journey uuid, p_minutes integer, p_lat double precision, p_lng double precision, p_accuracy real)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_expires timestamptz;
begin
  if not public.is_journey_member(p_journey) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_minutes < 1 or p_minutes > 1440 then raise exception 'invalid duration'; end if;
  delete from public.location_shares where expires_at <= now();
  v_expires := now() + make_interval(mins => p_minutes);
  insert into public.location_shares (journey_id, user_id, lat, lng, accuracy, updated_at, started_at, expires_at)
    values (p_journey, auth.uid(), p_lat, p_lng, p_accuracy, case when p_lat is null then null else now() end, now(), v_expires)
    on conflict (journey_id, user_id) do update
      set lat = excluded.lat, lng = excluded.lng, accuracy = excluded.accuracy, updated_at = excluded.updated_at,
          started_at = now(), expires_at = v_expires;
  return v_expires;
end;
$$;

-- Replace the latest point (only while sharing is active). Returns false if sharing has ended.
create function public.update_location(p_journey uuid, p_lat double precision, p_lng double precision, p_accuracy real)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_journey_member(p_journey) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.location_shares
    set lat = p_lat, lng = p_lng, accuracy = p_accuracy, updated_at = now()
    where journey_id = p_journey and user_id = auth.uid() and expires_at > now();
  if found then return true; end if;
  delete from public.location_shares where journey_id = p_journey and user_id = auth.uid();
  return false;
end;
$$;

-- Stop sharing: the point is deleted, not just hidden.
create function public.stop_location_sharing(p_journey uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.location_shares where journey_id = p_journey and user_id = auth.uid();
end;
$$;

-- Send an SOS alert to the family journey.
create function public.send_sos(p_journey uuid, p_category text, p_message text, p_lat double precision, p_lng double precision, p_accuracy real)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_journey_member(p_journey) then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.sos_alerts (journey_id, user_id, category, message, lat, lng, accuracy)
    values (p_journey, auth.uid(), p_category, nullif(trim(p_message), ''), p_lat, p_lng, p_accuracy)
    returning id into v_id;
  return v_id;
end;
$$;

-- The sender marks the alert resolved ("I am safe now").
create function public.resolve_sos(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.sos_alerts set resolved_at = now() where id = p_id and user_id = auth.uid() and resolved_at is null;
end;
$$;

-- A removed member's location share disappears with their membership.
create function public.remove_share_on_member_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.location_shares where journey_id = old.journey_id and user_id = old.user_id;
  return old;
end;
$$;
create trigger members_remove_share after delete on public.journey_members
  for each row execute function public.remove_share_on_member_delete();

revoke execute on function public.start_location_sharing(uuid, integer, double precision, double precision, real) from public, anon;
revoke execute on function public.update_location(uuid, double precision, double precision, real) from public, anon;
revoke execute on function public.stop_location_sharing(uuid) from public, anon;
revoke execute on function public.send_sos(uuid, text, text, double precision, double precision, real) from public, anon;
revoke execute on function public.resolve_sos(uuid) from public, anon;
grant execute on function public.start_location_sharing(uuid, integer, double precision, double precision, real) to authenticated;
grant execute on function public.update_location(uuid, double precision, double precision, real) to authenticated;
grant execute on function public.stop_location_sharing(uuid) to authenticated;
grant execute on function public.send_sos(uuid, text, text, double precision, double precision, real) to authenticated;
grant execute on function public.resolve_sos(uuid) to authenticated;
