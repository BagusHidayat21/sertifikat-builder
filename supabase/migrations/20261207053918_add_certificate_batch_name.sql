-- Optional human-readable batch/group name for certificates so an organization can group,
-- search, and filter issue runs in the certificates list and issue history.

alter table public.certificates
  add column batch_name text
  check (batch_name is null or length(trim(batch_name)) between 1 and 120);

comment on column public.certificates.batch_name is
  'Optional group or event name for an issue run (e.g. "Kunjungan SMKN 1 Malang Des 2026").';

create index certificates_batch_name_idx
  on public.certificates (tenant_id, lower(batch_name))
  where batch_name is not null;
