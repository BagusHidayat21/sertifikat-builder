-- members: certificate recipients of a tenant. Contains personal data (email, phone, address,
-- date of birth), so it is readable by tenant members only. The few columns shown on public
-- verification pages are opened to anon in the public_access migration.

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id) on delete restrict,
  name          text not null,
  organization  text,
  phone         text,
  email         text,
  job           text,
  date_of_birth date,
  address       text,
  city          text,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.members is 'Certificate recipients of a tenant. Personal data: tenant members only.';

create index members_tenant_id_idx on public.members (tenant_id);
create index members_email_idx on public.members (lower(email));

create trigger members_set_updated_at
  before update on public.members
  for each row execute function private.set_updated_at();

alter table public.members enable row level security;

revoke all on public.members from anon, authenticated;
grant select, insert, update, delete on public.members to authenticated, service_role;

create policy members_all_tenant_member on public.members
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
