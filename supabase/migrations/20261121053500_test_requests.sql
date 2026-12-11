-- Doctor-scheduled self-report tests (PHQ-9 / GAD-7) that the patient completes in the patient app.
-- Applied to the live project on 21 Nov 2026.
create table if not exists public.test_requests (
  id uuid primary key default gen_random_uuid(),
  patient_id text not null references public.patients(id) on delete cascade,
  scale text not null check (scale in ('PHQ-9', 'GAD-7')),
  requested_by text,
  note text check (note is null or char_length(note) <= 300),
  due_date date,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  assessment_id uuid references public.assessments(id) on delete set null
);

create index if not exists test_requests_patient_open_idx
  on public.test_requests (patient_id) where completed_at is null;
create index if not exists test_requests_assessment_idx on public.test_requests (assessment_id);

alter table public.test_requests enable row level security;

-- Same prototype access model as the other clinical tables (open anon policies; strict RLS is Phase 5 hardening).
create policy "Allow anon all test_requests" on public.test_requests
  for all to anon using (true) with check (true);
