-- Mutawif One — explicit table privileges for signed-in users.
-- Newer Supabase projects do not grant table access automatically, so the app got
-- "permission denied" (found in the live staging test, 1 Dec 2026). These grants only open the
-- door; Row Level Security policies still decide which rows each user can see or change.
-- Anonymous visitors (anon) get nothing.

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.journeys to authenticated;
grant select, delete on public.journey_members to authenticated;
grant select, update on public.journey_invitations to authenticated;
grant select on public.journey_records to authenticated;   -- writes only via push_record()
grant select on public.personal_records to authenticated;  -- writes only via push_personal_record()
