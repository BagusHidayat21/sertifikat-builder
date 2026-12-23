-- Tenant certificate codes: every organization gets a unique, short uppercase code used as the
-- prefix in default daily certificate numbers ({CODE}-{YYMMDD}-{SEQ:03}).
-- Existing rows are backfilled in creation order; new rows derive a code from their name when none
-- is provided, and owners may customize it in organization settings.

create function private.derive_tenant_code(p_name text) returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean text;
  v_words text[];
  v_filtered text[] := array[]::text[];
  v_word text;
  v_code text;
begin
  v_clean := upper(translate(coalesce(p_name, ''),
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÑñÇç',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuNnCc'));
  v_clean := regexp_replace(v_clean, '[^A-Z0-9]+', ' ', 'g');
  v_clean := btrim(v_clean);

  if v_clean = '' then
    return 'ORG';
  end if;

  v_words := string_to_array(v_clean, ' ');

  foreach v_word in array v_words loop
    if v_word <> '' and v_word not in ('PT', 'CV', 'UD', 'TBK', 'YAYASAN', 'INC', 'LTD', 'LLC', 'CORP') then
      v_filtered := array_append(v_filtered, v_word);
    end if;
  end loop;

  if coalesce(array_length(v_filtered, 1), 0) = 0 then
    v_filtered := v_words;
  end if;

  if array_length(v_filtered, 1) >= 3 then
    v_code := left(v_filtered[1], 1)
           || left(v_filtered[2], 1)
           || left(v_filtered[3], 1)
           || coalesce(left(v_filtered[4], 1), '');
  elsif array_length(v_filtered, 1) = 2 then
    v_code := left(v_filtered[1], 2) || left(v_filtered[2], 2);
  else
    v_code := left(v_filtered[1], 4);
  end if;

  v_code := regexp_replace(v_code, '[^A-Z0-9]', '', 'g');
  if length(v_code) < 2 then
    v_code := 'ORG';
  end if;

  return left(v_code, 10);
end
$$;
comment on function private.derive_tenant_code(text) is
  'Derives a short uppercase ASCII certificate prefix (2-10 chars) from an organization name.';
revoke all on function private.derive_tenant_code(text) from public;

create function private.unique_tenant_code(p_base text, p_tenant uuid) returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text := coalesce(nullif(left(regexp_replace(upper(coalesce(p_base, '')), '[^A-Z0-9]', '', 'g'), 10), ''), 'ORG');
  v_code text;
  v_n    integer := 1;
begin
  if length(v_base) < 2 then
    v_base := 'ORG';
  end if;
  v_code := v_base;
  while exists (select 1 from public.tenants t where t.code = v_code and t.id <> p_tenant) loop
    v_n := v_n + 1;
    v_code := left(v_base, 10 - length(v_n::text)) || v_n::text;
  end loop;
  return v_code;
end
$$;
revoke all on function private.unique_tenant_code(text, uuid) from public;

create function private.tenants_assign_code() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_candidate text := regexp_replace(upper(coalesce(new.code, '')), '[^A-Z0-9]', '', 'g');
begin
  if v_candidate = '' or length(v_candidate) < 2 or length(v_candidate) > 10 then
    v_candidate := private.derive_tenant_code(new.name);
  end if;
  new.code := private.unique_tenant_code(v_candidate, new.id);
  return new;
end
$$;
revoke all on function private.tenants_assign_code() from public;

alter table public.tenants
  add column code text;

-- Backfill in creation order so the oldest organization keeps the clean prefix.
do $$
declare
  r record;
begin
  for r in select id, name from public.tenants order by created_at, id loop
    update public.tenants
      set code = private.unique_tenant_code(private.derive_tenant_code(r.name), r.id)
      where id = r.id;
  end loop;
end
$$;

create trigger tenants_assign_code
  before insert on public.tenants
  for each row execute function private.tenants_assign_code();

alter table public.tenants
  alter column code set not null,
  add constraint tenants_code_format check (code ~ '^[A-Z0-9]{2,10}$');
create unique index tenants_code_key on public.tenants (code);

comment on column public.tenants.code is
  'Short unique uppercase prefix for default certificate numbers ({CODE}-{YYMMDD}-{SEQ:03}). Editable by owner.';
