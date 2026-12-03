-- Tenant slugs: unique, URL-safe, assigned on insert even when the caller cannot see the tenant
-- that already uses the slug.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select is(private.slugify('Universitas Bina Insani'), 'universitas-bina-insani', 'slugify joins words');
select is(private.slugify('  Café   Ñusa!! 2026 '), 'cafe-nusa-2026', 'slugify drops accents and symbols');
select is(private.slugify('***'), 'organisasi', 'slugify falls back when nothing is left');

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'a@test.local'),
  ('b0000000-0000-4000-8000-00000000000b', 'b@test.local');
update public.profiles set role = 'owner'
  where id in ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b');

insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000000', 'Pelatihan Kita', 'a0000000-0000-4000-8000-00000000000a');
select is((select slug from public.tenants where id = 'a1000000-0000-4000-8000-000000000000'),
  'pelatihan-kita', 'a slug is made from the name');

-- B cannot see A's tenant, yet must not receive the same slug.
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
insert into public.tenants (id, name, slug, owner_user_id) values
  ('b1000000-0000-4000-8000-000000000000', 'Pelatihan Kita', 'pelatihan-kita', 'b0000000-0000-4000-8000-00000000000b');
select is((select slug from public.tenants where id = 'b1000000-0000-4000-8000-000000000000'),
  'pelatihan-kita-2', 'a taken slug gets a number, even when the other tenant is invisible');
insert into public.tenants (id, name, slug, owner_user_id) values
  ('b2000000-0000-4000-8000-000000000000', 'Lain', '../Bad Slug', 'b0000000-0000-4000-8000-00000000000b');
select is((select slug from public.tenants where id = 'b2000000-0000-4000-8000-000000000000'),
  'bad-slug', 'an invalid slug is cleaned');
select throws_ok(
  $$update public.tenants set slug = 'Not Valid' where id = 'b2000000-0000-4000-8000-000000000000'$$,
  '23514', null, 'an update cannot store an invalid slug');
select throws_ok(
  $$update public.tenants set slug = 'pelatihan-kita' where id = 'b2000000-0000-4000-8000-000000000000'$$,
  '23505', null, 'an update cannot take a slug in use');
reset role;

select col_not_null('public', 'tenants', 'slug', 'every tenant has a slug');

select * from finish();
rollback;
