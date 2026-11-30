-- Run once in the Supabase SQL Editor. All names and rooms are fictional.
create type public.reservation_status as enum ('confirmed', 'cancelled');

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (length(btrim(student_name)) between 1 and 100),
  room_name text not null check (length(btrim(room_name)) between 1 and 100),
  start_time timestamptz not null,
  end_time timestamptz not null,
  status public.reservation_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint valid_time_range check (end_time > start_time),
  constraint finite_times check (isfinite(start_time) and isfinite(end_time))
);

alter table public.reservations enable row level security;
-- No public policies: browsers cannot read or change rows directly.
revoke all on table public.reservations from anon, authenticated;
grant select, insert, update, delete on table public.reservations to service_role;

insert into public.reservations (student_name, room_name, start_time, end_time, status)
values
  ('Alex Example', 'Library Room A', '2027-02-15T14:00:00Z', '2027-02-15T15:00:00Z', 'confirmed'),
  ('Jordan Sample', 'Library Room B', '2027-02-15T16:00:00Z', '2027-02-15T17:00:00Z', 'cancelled'),
  ('Taylor Demo', 'Science Room C', '2027-02-16T18:00:00Z', '2027-02-16T19:30:00Z', 'confirmed');
