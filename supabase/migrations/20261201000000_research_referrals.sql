-- Doctor-initiated research study referrals that the patient reviews and consents to in the patient app.
create table if not exists public.research_referrals (
  id uuid primary key default gen_random_uuid(),
  patient_id text not null references public.patients(id) on delete cascade,
  study_id text not null,
  study_title text not null,
  referred_by text,
  note text check (note is null or char_length(note) <= 300),
  status text not null default 'referred' check (status in ('referred', 'seen', 'consented', 'declined', 'withdrawn', 'cancelled')),
  consent_text_version text,
  referred_at timestamptz not null default now(),
  seen_at timestamptz,
  responded_at timestamptz,
  withdrawn_at timestamptz,
  cancelled_at timestamptz
);

create unique index if not exists research_referrals_active_unique_idx
  on public.research_referrals (patient_id, study_id)
  where status in ('referred', 'seen', 'consented');

create index if not exists research_referrals_patient_idx
  on public.research_referrals (patient_id);

alter table public.research_referrals enable row level security;

-- Same prototype access model as the other clinical tables (open anon policies; strict RLS is Phase 5 hardening).
create policy "Allow anon all research_referrals" on public.research_referrals
  for all to anon using (true) with check (true);
