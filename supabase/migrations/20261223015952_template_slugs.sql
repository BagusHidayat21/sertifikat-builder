-- Template slugs: every template gets a unique, URL-safe slug within its tenant so the editor
-- URL is /org/<org>/templates/<slug> instead of exposing raw UUIDs. Existing rows are backfilled
-- in creation order; new rows auto-generate a slug from their name via private.slugify().

create function private.unique_template_slug(
  p_base     text,
  p_tenant   uuid,
  p_template uuid
) returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text := coalesce(nullif(left(private.slugify(p_base), 64), ''), 'template');
  v_slug text := v_base;
  v_n    integer := 1;
begin
  while exists (
    select 1
    from public.templates t
    where t.tenant_id = p_tenant
      and t.slug = v_slug
      and t.id <> p_template
  ) loop
    v_n := v_n + 1;
    v_slug := left(v_base, 64 - length(v_n::text) - 1) || '-' || v_n;
  end loop;
  return v_slug;
end
$$;
revoke all on function private.unique_template_slug(text, uuid, uuid) from public;

create function private.templates_assign_slug() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.slug is null or new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(new.slug) > 64 then
    new.slug := private.slugify(coalesce(nullif(new.slug, ''), new.name));
  end if;
  new.slug := private.unique_template_slug(new.slug, new.tenant_id, new.id);
  return new;
end
$$;
revoke all on function private.templates_assign_slug() from public;

alter table public.templates
  add column slug text;

do $$
declare
  r record;
begin
  for r in select id, tenant_id, name from public.templates order by created_at, id loop
    update public.templates
      set slug = private.unique_template_slug(r.name, r.tenant_id, r.id)
      where id = r.id;
  end loop;
end
$$;

create trigger templates_assign_slug
  before insert on public.templates
  for each row execute function private.templates_assign_slug();

alter table public.templates
  alter column slug set not null,
  add constraint templates_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 64);
create unique index templates_tenant_slug_key on public.templates (tenant_id, slug);

comment on column public.templates.slug is
  'URL-safe slug of the template within its tenant (/org/<org>/templates/<slug>). Auto-assigned from name on insert.';
