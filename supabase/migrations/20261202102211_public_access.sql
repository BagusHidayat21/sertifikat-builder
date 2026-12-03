-- Everything a logged-out visitor (role anon) can read, in one place.
-- Public pages: /cek, /certificate, /c, /search, /about (counts).
--
--   certificates  rows with is_public = true, all columns
--   templates     all rows (name, category, orientation are shown with a certificate)
--   members       only id, name, organization, and only of members who have a public certificate
--
-- Nothing else is granted to anon: profiles, tenants, invites, counters and render data answer
-- "permission denied" to logged-out requests.

grant select on public.certificates to anon;
create policy certificates_select_public on public.certificates
  for select to anon
  using (is_public);

grant select on public.templates to anon;
create policy templates_select_all on public.templates
  for select to anon, authenticated
  using (true);

grant select (id, name, organization) on public.members to anon;
create policy members_select_with_public_certificate on public.members
  for select to anon
  using (exists (
    select 1 from public.certificates c
    where c.member_id = members.id and c.is_public
  ));
