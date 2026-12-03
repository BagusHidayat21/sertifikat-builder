-- tenant slugs: every organization gets a unique, URL-safe slug, because the dashboard lives at
-- /o/<slug>/... (docs/ROADMAP.md, R5). Existing rows are backfilled; new rows get one from their
-- name when the client sends none, an invalid one or one that is already taken.

create function private.slugify(p_text text) returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      left(
        trim(both '-' from regexp_replace(
          lower(translate(coalesce(p_text, ''),
            'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÑñÇç',
            'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuNnCc')),
          '[^a-z0-9]+', '-', 'g')),
        48),
      ''),
    'organisasi');
$$;
comment on function private.slugify(text) is 'Lower-case ASCII words joined by "-", at most 48 characters.';
revoke all on function private.slugify(text) from public;

-- Returns p_base, or p_base-2, p_base-3, ... whichever is not used by another tenant.
-- SECURITY DEFINER because RLS hides other tenants, and their slugs must still be avoided.
create function private.unique_tenant_slug(p_base text, p_tenant uuid) returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_slug text := p_base;
  v_n    integer := 1;
begin
  while exists (select 1 from public.tenants t where t.slug = v_slug and t.id <> p_tenant) loop
    v_n := v_n + 1;
    v_slug := left(p_base, 48 - length(v_n::text) - 1) || '-' || v_n;
  end loop;
  return v_slug;
end
$$;
revoke all on function private.unique_tenant_slug(text, uuid) from public;

create function private.tenants_assign_slug() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.slug is null or new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(new.slug) > 48 then
    new.slug := private.slugify(coalesce(nullif(new.slug, ''), new.name));
  end if;
  new.slug := private.unique_tenant_slug(new.slug, new.id);
  return new;
end
$$;
revoke all on function private.tenants_assign_slug() from public;

-- Backfill in creation order, so the oldest organization keeps the plain slug.
do $$
declare
  r record;
begin
  update public.tenants set slug = null;
  for r in select id, name from public.tenants order by created_at, id loop
    update public.tenants
      set slug = private.unique_tenant_slug(private.slugify(r.name), r.id)
      where id = r.id;
  end loop;
end
$$;

create trigger tenants_assign_slug
  before insert on public.tenants
  for each row execute function private.tenants_assign_slug();

drop index public.tenants_slug_idx;
alter table public.tenants
  alter column slug set not null,
  add constraint tenants_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 48);
create unique index tenants_slug_key on public.tenants (slug);

comment on column public.tenants.slug is 'URL name of the organization (/o/<slug>). Unique; set from the name on insert.';
