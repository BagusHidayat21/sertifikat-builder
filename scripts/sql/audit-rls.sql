-- ============================================================
-- AUDIT RLS (READ-ONLY). Run in the Supabase SQL Editor and keep the output.
-- Nothing here modifies data. Run BEFORE migrations/009_security_rls_hardening.sql.
-- ============================================================

-- 1. All policies on public + storage schemas
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 2. Which public tables have RLS enabled?
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 3. Column types the new policies depend on (tenant_id must be uuid for is_tenant_member(uuid, ...))
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('tenant_members','tenants','tenant_invites','certificates','members','templates','scores','email_whitelist','users')
  and column_name in ('id','tenant_id','user_id','owner_user_id','status','role','subscription','is_active','email','is_public','template_id')
order by table_name, column_name;

-- 4. Rows that would become unreachable after tenant-based policies (tenant_id is null)
select 'certificates' as table_name, count(*) filter (where tenant_id is null) as rows_without_tenant, count(*) as total from certificates
union all
select 'members', count(*) filter (where tenant_id is null), count(*) from members
union all
select 'templates', count(*) filter (where tenant_id is null), count(*) from templates;

-- 5. Role distribution (sanity check before locking down email_whitelist.role)
select role, subscription, count(*) from email_whitelist group by 1, 2 order by 3 desc;

-- 6. Storage buckets
select id, name, public from storage.buckets order by name;

-- 7. Columns of members that anon can currently read
select grantee, privilege_type, column_name
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'members' and grantee in ('anon', 'authenticated')
order by grantee, column_name;
