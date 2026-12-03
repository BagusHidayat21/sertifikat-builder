-- templates: certificate designs of a tenant (background image(s) + layout_config with text, photo
-- and QR layers). Read access for everyone is granted in the public_access migration, because public
-- certificate pages show the template name, category and orientation.

create table public.templates (
  id                         uuid primary key default gen_random_uuid(),
  tenant_id                  uuid not null references public.tenants (id) on delete restrict,
  name                       text not null,
  category                   text not null,
  orientation                text not null,
  image_path                 text,
  preview_image_path         text,
  thumbnail_path             text,
  preview_thumbnail_path     text,
  certificate_thumbnail_path text,
  certificate_image_url      text,
  score_image_url            text,
  is_dual_template           boolean not null default false,
  layout_config              jsonb check (layout_config is null or jsonb_typeof(layout_config) = 'object'),
  layout_config_updated_at   timestamptz,
  layout_config_updated_by   uuid references auth.users (id) on delete set null,
  is_layout_configured       boolean not null default false,
  status                     text not null default 'draft' check (status in ('ready', 'draft')),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
comment on table public.templates is 'Certificate designs. status becomes ready once the layout is saved.';
comment on column public.templates.is_dual_template is
  'Two sides: certificate (image_path) and score sheet (preview_image_path).';
comment on column public.templates.layout_config is
  'Layers (text/photo/QR), fonts, canvas size, numbering and pdfBackground. Shape: src/types/template-layout.ts.';

create index templates_tenant_id_idx on public.templates (tenant_id);
create index templates_layout_config_updated_by_idx on public.templates (layout_config_updated_by);

create trigger templates_set_updated_at
  before update on public.templates
  for each row execute function private.set_updated_at();

alter table public.templates enable row level security;

revoke all on public.templates from anon, authenticated;
grant select, insert, update, delete on public.templates to authenticated, service_role;

create policy templates_insert_tenant_member on public.templates
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id));
create policy templates_update_tenant_member on public.templates
  for update to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy templates_delete_tenant_member on public.templates
  for delete to authenticated
  using (private.is_tenant_member(tenant_id));
