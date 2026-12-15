alter table public.certificates
  add column if not exists email_sent_at timestamptz;

comment on column public.certificates.email_sent_at is
  'Timestamp of the last time this certificate was emailed to its recipient.';
