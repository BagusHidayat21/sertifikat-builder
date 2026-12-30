-- Tenant-scoped certificate_no uniqueness + mandatory globally-unique check_number
-- + denormalized issuer_name snapshot for safe public disambiguation without exposing tenants table.

-- 1. Replace global UNIQUE(certificate_no) with UNIQUE(tenant_id, certificate_no)
alter table public.certificates
  drop constraint if exists certificates_certificate_no_key;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'certificates_tenant_certificate_no_key'
      and conrelid = 'public.certificates'::regclass
  ) then
    alter table public.certificates
      add constraint certificates_tenant_certificate_no_key unique (tenant_id, certificate_no);
  end if;
end $$;

create index if not exists certificates_certificate_no_idx
  on public.certificates (certificate_no);

-- 2. Denormalized issuer_name snapshot (filled from tenants.name)
alter table public.certificates
  add column if not exists issuer_name text;

update public.certificates c
   set issuer_name = t.name
  from public.tenants t
 where c.tenant_id = t.id
   and (c.issuer_name is null or btrim(c.issuer_name) = '');

-- 3. Cryptographically random unambiguous check_number generator (matches JS randomCode)
create or replace function private.generate_check_number(p_length int default 10)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_len      int := greatest(6, least(coalesce(p_length, 10), 32));
  v_bytes    bytea;
  v_code     text;
  v_attempt  int;
  i          int;
begin
  for v_attempt in 1..20 loop
    v_bytes := extensions.gen_random_bytes(v_len);
    v_code := '';
    for i in 0..(v_len - 1) loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;

    if not exists (
      select 1 from public.certificates where check_number = v_code
    ) then
      return v_code;
    end if;
  end loop;

  raise exception 'Could not generate a unique check_number after 20 attempts';
end
$$;

-- 4. Backfill existing certificates that lack a check_number, then enforce NOT NULL + full UNIQUE
do $$
declare
  r record;
begin
  for r in
    select id
    from public.certificates
    where check_number is null or btrim(check_number) = ''
  loop
    update public.certificates
       set check_number = private.generate_check_number(10)
     where id = r.id;
  end loop;
end $$;

drop index if exists public.certificates_check_number_key;
create unique index certificates_check_number_key
  on public.certificates (check_number);

alter table public.certificates
  alter column check_number set not null;

-- 5. BEFORE INSERT trigger guarantees check_number & issuer_name even for manual imports/scripts
create or replace function private.fill_certificate_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.check_number is null or btrim(new.check_number) = '' then
    new.check_number := private.generate_check_number(10);
  end if;

  if new.issuer_name is null or btrim(new.issuer_name) = '' then
    select t.name
      into new.issuer_name
    from public.tenants t
    where t.id = new.tenant_id;
  end if;

  return new;
end
$$;

drop trigger if exists certificates_fill_defaults on public.certificates;
create trigger certificates_fill_defaults
  before insert on public.certificates
  for each row execute function private.fill_certificate_defaults();

-- 6. Include check_number in public.list_my_certificates()
drop function if exists public.list_my_certificates();

create function public.list_my_certificates()
returns table (
  id                        uuid,
  certificate_no            text,
  check_number              text,
  name                      text,
  category                  text,
  issue_date                date,
  expired_date              date,
  is_public                 boolean,
  certificate_image_url     text,
  certificate_thumbnail_url text,
  pdf_url                   text,
  tenant_name               text,
  template_name             text,
  updated_at                timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  select lower(u.email)
    into v_email
  from auth.users u
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null;

  if v_email is null or v_email = '' then
    return;
  end if;

  return query
    select
      c.id,
      c.certificate_no,
      c.check_number,
      c.name,
      coalesce(c.category, tpl.category) as category,
      c.issue_date,
      c.expired_date,
      c.is_public,
      c.certificate_image_url,
      c.certificate_thumbnail_url,
      c.pdf_url,
      t.name as tenant_name,
      tpl.name as template_name,
      c.updated_at
    from public.certificates c
    join public.members m on m.id = c.member_id
    left join public.tenants t on t.id = c.tenant_id
    left join public.templates tpl on tpl.id = c.template_id
    where lower(m.email) = v_email
    order by c.issue_date desc, c.created_at desc;
end
$$;

comment on function public.list_my_certificates() is
  'RPC: returns certificates matching the caller''s confirmed auth.users email across organizations.';

revoke all on function public.list_my_certificates() from public, anon;
grant execute on function public.list_my_certificates() to authenticated, service_role;
