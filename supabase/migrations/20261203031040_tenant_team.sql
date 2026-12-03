-- tenant_team(): the people of a tenant with their name and email, for the dashboard's team page.
-- profiles is readable only row-by-row by its owner (profiles_select_own), so members could not see
-- each other's names. This function returns a few safe columns, and only to members of the tenant.

create function public.tenant_team(p_tenant uuid)
returns table (
  member_id  uuid,
  user_id    uuid,
  role       text,
  status     text,
  joined_at  timestamptz,
  email      text,
  full_name  text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.user_id, m.role, m.status, m.created_at, p.email, p.full_name, p.avatar_url
  from public.tenant_members m
  left join public.profiles p on p.id = m.user_id
  where m.tenant_id = p_tenant
    and private.is_tenant_member(p_tenant)
  order by case m.role when 'owner' then 0 when 'manager' then 1 else 2 end, m.created_at;
$$;
comment on function public.tenant_team(uuid) is
  'Members of a tenant with email, name and avatar. Empty unless the caller is a member of it.';

revoke all on function public.tenant_team(uuid) from public;
grant execute on function public.tenant_team(uuid) to authenticated;
