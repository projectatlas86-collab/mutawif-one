-- Sprint 9: push notifications for family SOS (Master Instruction 10.6).
-- A phone saves its own push address after the user taps "Turn on notifications".
-- When someone sends an SOS, the "notify-sos" server function sends a notification to the
-- other members of that family journey. Push addresses are never readable from the app.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 10 and 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
-- No policies and no table grants for app users: only the functions below touch this table.

-- When the server function has sent notifications for an alert (each alert notifies once).
alter table public.sos_alerts add column notified_at timestamptz;

-- Save (or move to this account) the push address of the current phone. At most 10 phones per user.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_subscriptions where id in (
    select id from public.push_subscriptions where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;

-- Turn notifications off on this phone (only your own address).
create function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Called by the SOS sender (through the server function): allowed once per alert, only by the
-- person who sent it, only within 10 minutes. Returns false if notifications were already sent.
create function public.claim_sos_push(p_alert uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  update public.sos_alerts set notified_at = now()
    where id = p_alert and user_id = auth.uid() and notified_at is null
      and resolved_at is null and created_at > now() - interval '10 minutes';
  get diagnostics v_count = row_count;
  return v_count = 1;
end $$;

-- Server function only: where to send the notification for an alert (other members' phones).
create function public.sos_push_targets(p_alert uuid)
returns table (endpoint text, p256dh text, auth text, sender_name text, category text)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, coalesce(p.display_name, ''), a.category
  from public.sos_alerts a
  join public.journey_members m on m.journey_id = a.journey_id and m.user_id <> a.user_id
  join public.push_subscriptions s on s.user_id = m.user_id
  left join public.profiles p on p.id = a.user_id
  where a.id = p_alert and a.notified_at is not null;
$$;

-- Server function only: forget push addresses the push service says no longer exist.
create function public.forget_push_endpoints(p_endpoints text[])
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = any (p_endpoints);
$$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
revoke all on function public.delete_push_subscription(text) from public, anon;
revoke all on function public.claim_sos_push(uuid) from public, anon;
revoke all on function public.sos_push_targets(uuid) from public, anon, authenticated;
revoke all on function public.forget_push_endpoints(text[]) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
grant execute on function public.claim_sos_push(uuid) to authenticated;
grant execute on function public.sos_push_targets(uuid) to service_role;
grant execute on function public.forget_push_endpoints(text[]) to service_role;
