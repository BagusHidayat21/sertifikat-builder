-- tenant_team(): members see their colleagues' names; outsiders and anon see nothing.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'a@test.local'),
  ('b0000000-0000-4000-8000-00000000000b', 'b@test.local'),
  ('c0000000-0000-4000-8000-00000000000c', 'c@test.local');
update public.profiles set role = 'owner', full_name = 'Ani'
  where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profiles set full_name = 'Budi' where id = 'b0000000-0000-4000-8000-00000000000b';

insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000000', 'Tim Ani', 'a0000000-0000-4000-8000-00000000000a');
insert into public.tenant_members (tenant_id, user_id, role) values
  ('a1000000-0000-4000-8000-000000000000', 'b0000000-0000-4000-8000-00000000000b', 'staff');

-- A member (B, staff) sees the whole team, owner first.
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.tenant_team('a1000000-0000-4000-8000-000000000000')), 2,
  'a member sees every member');
select is((select full_name from public.tenant_team('a1000000-0000-4000-8000-000000000000') limit 1), 'Ani',
  'the owner comes first, with a name');

-- An outsider (C) gets nothing.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.tenant_team('a1000000-0000-4000-8000-000000000000')), 0,
  'an outsider sees no one');
reset role;

-- anon may not call it at all.
set local role anon;
select throws_ok($$select * from public.tenant_team('a1000000-0000-4000-8000-000000000000')$$,
  '42501', null, 'anon cannot call tenant_team');
reset role;

select * from finish();
rollback;
