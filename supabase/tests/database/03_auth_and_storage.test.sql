-- Account triggers and storage policies.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- Client-controlled metadata must never grant a role
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values (
  'a0000000-0000-4000-8000-00000000000a', 'Mixed.Case@Test.Local',
  '{"full_name":"Alice","role":"owner","avatar_url":"http://insecure.example/a.png"}',
  '{"provider":"google"}'
);
select is(
  (select row(role, subscription, email, full_name, avatar_url, auth_provider)::text
   from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'),
  row('user', false, 'mixed.case@test.local', 'Alice', null::text, 'google')::text,
  'signUp creates a plain user profile; metadata role and non-https avatar are ignored');

update auth.users set email = 'New@Test.Local' where id = 'a0000000-0000-4000-8000-00000000000a';
select is((select email from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'),
  'new@test.local', 'email changes are copied to the profile');

insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'staff@test.local');
update public.profiles set role = 'staff' where id = 'b0000000-0000-4000-8000-00000000000b';

-- As the plain user A
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('templates', 'pgtap/a.png')$$,
  '42501', null, 'a plain user cannot upload to templates');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', 'a0000000-0000-4000-8000-00000000000a/a.png')$$,
  'any logged-in user can upload an avatar under their own user folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('certificates', 'pgtap/a.png')$$,
  '42501', null, 'certificates are written by the server only');

-- As the staff user B
reset role;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('templates', 'pgtap/b.png')$$,
  'a dashboard user can upload to templates');

reset role;
set local role anon;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', 'pgtap/anon.png')$$,
  '42501', null, 'anon cannot upload');

reset role;
select * from finish();
rollback;
