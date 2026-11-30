-- Curated mental-health care directory for the Find Care screen.
-- Add rows only for providers your team has checked; set verified = true only after verification.

create table if not exists public.care_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('clinician', 'ngo', 'ambulance')),
  lat double precision not null,
  lon double precision not null,
  address text,
  phone text,
  website text,
  notes text,
  verified boolean not null default false,
  created_at timestamptz default now()
);

alter table public.care_providers enable row level security;

-- The app can read the directory; only the dashboard / service role can change it.
create policy "Allow anon read of care providers"
  on public.care_providers
  for select
  to anon
  using (true);
