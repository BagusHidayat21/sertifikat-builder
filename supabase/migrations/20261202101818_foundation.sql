-- Foundation: conventions every later migration relies on.
--
-- 1. Schema `private` holds internal functions (RLS helpers, triggers). It is not in the Data API's
--    exposed schemas (supabase/config.jsonc → api.schemas), so nothing in it is callable as RPC.
-- 2. New tables and functions in `public` and `private` are NOT granted to anon/authenticated
--    automatically. Every migration grants exactly what each role needs, next to the object.
--    (Supabase grants ALL by default; that silently exposes new tables to the API, guarded only by RLS.)
-- 3. One shared trigger function keeps `updated_at` current.

create schema private;
comment on schema private is
  'Internal helpers (RLS checks, trigger functions). Not exposed through the Data API.';

revoke all on schema private from public;
-- Policies call private.* functions with the privileges of the requesting role.
grant usage on schema private to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema private
  revoke all on functions from anon, authenticated;

create function private.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;
comment on function private.set_updated_at() is 'BEFORE UPDATE trigger: sets updated_at to now().';
revoke all on function private.set_updated_at() from public;
