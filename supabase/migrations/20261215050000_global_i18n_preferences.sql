-- M1: Global i18n, timezone, and multi-currency defaults on profiles and tenants.
alter table public.profiles
  add column if not exists preferred_locale text not null default 'en',
  add column if not exists timezone text not null default 'UTC';

comment on column public.profiles.preferred_locale is
  'User preferred UI language/locale (default en).';
comment on column public.profiles.timezone is
  'User preferred IANA timezone name (default UTC).';

alter table public.tenants
  add column if not exists billing_currency text not null default 'USD',
  add column if not exists default_timezone text not null default 'UTC',
  add column if not exists country_code text;

alter table public.tenants
  drop constraint if exists tenants_billing_currency_check;
alter table public.tenants
  add constraint tenants_billing_currency_check
  check (billing_currency ~ '^[A-Z]{3}$');

comment on column public.tenants.billing_currency is
  'ISO-4217 3-letter currency code for tenant billing wallet (default USD).';
comment on column public.tenants.default_timezone is
  'Default IANA timezone for organization dates and reports (default UTC).';
comment on column public.tenants.country_code is
  'ISO-3166-1 alpha-2 country code (e.g. ID, US, SG).';
