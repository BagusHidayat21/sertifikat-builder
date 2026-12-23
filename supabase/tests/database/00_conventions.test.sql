-- Schema conventions that every migration must keep (docs/DATABASE.md §3).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select is(
  (select array_agg(tablename::text order by tablename) from pg_tables
   where schemaname = 'public' and not rowsecurity),
  null,
  'RLS is enabled on every table in public'
);

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'p')),
  null,
  'every table in public has a primary key'
);

select is(
  (select array_agg(tablename || '.' || policyname order by tablename, policyname) from pg_policies
   where schemaname in ('public', 'storage') and roles = '{public}'),
  null,
  'every policy names its roles (no policy applies to PUBLIC)'
);

select is(
  (select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null,
  'every SECURITY DEFINER function pins its search_path'
);

select is(
  (select array_agg(table_name || ':' || privilege_type order by table_name, privilege_type)
   from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'),
  array['certificates:SELECT', 'templates:SELECT']::text[],
  'anon has table privileges only for public reads'
);

select is(
  (select array_agg(column_name::text order by column_name) from information_schema.column_privileges
   where grantee = 'anon' and table_schema = 'public' and table_name = 'members' and privilege_type = 'SELECT'),
  array['id', 'name', 'organization']::text[],
  'anon may read only id, name, organization of members'
);

select is(
  (select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')),
  null,
  'anon cannot execute any application function'
);

select is(
  (select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')),
  array['list_my_certificates()', 'next_certificate_seq(text)', 'tenant_team(uuid)']::text[],
  'only approved RPCs are callable by logged-in users'
);

select * from finish();
rollback;
