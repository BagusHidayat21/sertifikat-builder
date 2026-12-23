-- Audit Phase 3 scaling & concurrency RPCs:
-- 1. allocate_certificate_seq_batch(p_scope, p_count): reserves N sequential numbers atomically
--    in one round-trip, eliminating per-row exists() checks and racy client-side fallbacks.
-- 2. list_tenant_batch_counts(p_tenant_id): groups certificate counts by batch_name in SQL
--    (SECURITY INVOKER, RLS-enforced), replacing full-tenant client-side scans.
-- 3. find_referenced_storage_paths(p_bucket, p_candidates): checks only the K candidate paths
--    against DB references across all tenants (SECURITY DEFINER), replacing full-table JSONB scans.

-- ------------------------------------------------------------
-- 1. Batch atomic sequence allocator
-- ------------------------------------------------------------
create function public.allocate_certificate_seq_batch(
  p_scope text,
  p_count integer
) returns table (first_seq integer, last_seq integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_last integer;
begin
  if not private.is_dashboard_user() then
    raise exception 'not allowed to issue certificate numbers' using errcode = '42501';
  end if;
  if p_scope is null or length(p_scope) = 0 or length(p_scope) > 100 then
    raise exception 'invalid counter scope' using errcode = '22023';
  end if;
  if p_count is null or p_count < 1 or p_count > 5000 then
    raise exception 'invalid batch count (must be 1..5000)' using errcode = '22023';
  end if;

  insert into public.certificate_counters as c (scope, last_value)
  values (p_scope, p_count)
  on conflict (scope) do update
    set last_value = c.last_value + p_count,
        updated_at = now()
  returning c.last_value into v_last;

  return query select (v_last - p_count + 1)::integer, v_last::integer;
end
$$;
comment on function public.allocate_certificate_seq_batch(text, integer) is
  'RPC: atomically reserves p_count (1..5000) sequential numbers for a counter scope. Dashboard users only.';
revoke all on function public.allocate_certificate_seq_batch(text, integer) from public;
grant execute on function public.allocate_certificate_seq_batch(text, integer) to authenticated;

-- ------------------------------------------------------------
-- 2. Tenant batch name counts (SECURITY INVOKER — RLS enforced)
-- ------------------------------------------------------------
create function public.list_tenant_batch_counts(
  p_tenant_id uuid
) returns table (batch_name text, cert_count bigint, latest_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    nullif(btrim(c.batch_name), '') as batch_name,
    count(*)::bigint as cert_count,
    max(c.created_at) as latest_at
  from public.certificates c
  where c.tenant_id = p_tenant_id
  group by nullif(btrim(c.batch_name), '')
  order by max(c.created_at) desc;
$$;
comment on function public.list_tenant_batch_counts(uuid) is
  'RPC: certificate counts grouped by trimmed batch_name (null = ungrouped), newest first. Enforces RLS.';
revoke all on function public.list_tenant_batch_counts(uuid) from public;
grant execute on function public.list_tenant_batch_counts(uuid) to authenticated;

-- ------------------------------------------------------------
-- 3. Targeted storage path reference check (SECURITY DEFINER)
-- ------------------------------------------------------------
create function public.find_referenced_storage_paths(
  p_bucket     text,
  p_candidates text[]
) returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_cand text;
  v_pattern text;
  v_found boolean;
begin
  if v_role <> 'service_role' and not private.is_dashboard_user() then
    raise exception 'not allowed to check storage references' using errcode = '42501';
  end if;
  if p_bucket not in ('templates', 'tenants', 'profile') then
    raise exception 'unsupported storage bucket' using errcode = '22023';
  end if;
  if p_candidates is null or array_length(p_candidates, 1) is null then
    return;
  end if;

  for v_cand in
    select distinct c from unnest(p_candidates) as c
    where c is not null and length(btrim(c)) > 0
  loop
    -- Escape regex metacharacters and match as a path boundary inside URLs, paths, or JSON strings.
    v_pattern := '(^|/)' || regexp_replace(v_cand, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '($|[?#"])';
    v_found := false;

    if p_bucket = 'templates' then
      select exists (
        select 1
        from public.templates t
        where coalesce(t.image_path, '') ~ v_pattern
           or coalesce(t.preview_image_path, '') ~ v_pattern
           or coalesce(t.thumbnail_path, '') ~ v_pattern
           or coalesce(t.preview_thumbnail_path, '') ~ v_pattern
           or coalesce(t.certificate_thumbnail_path, '') ~ v_pattern
           or coalesce(t.certificate_image_url, '') ~ v_pattern
           or coalesce(t.score_image_url, '') ~ v_pattern
           or coalesce(t.layout_config::text, '') ~ v_pattern
      ) into v_found;
    elsif p_bucket = 'tenants' then
      select exists (
        select 1
        from public.tenants t
        where coalesce(t.logo_url, '') ~ v_pattern
           or coalesce(t.cover_url, '') ~ v_pattern
      ) into v_found;
    elsif p_bucket = 'profile' then
      select exists (
        select 1
        from public.profiles p
        where coalesce(p.avatar_url, '') ~ v_pattern
      ) into v_found;
    end if;

    if v_found then
      return next v_cand;
    end if;
  end loop;
end
$$;
comment on function public.find_referenced_storage_paths(text, text[]) is
  'RPC: returns the subset of p_candidates still referenced by DB rows in p_bucket across all tenants.';
revoke all on function public.find_referenced_storage_paths(text, text[]) from public;
grant execute on function public.find_referenced_storage_paths(text, text[]) to authenticated, service_role;
