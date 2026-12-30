-- Support Tickets (`public.support_tickets` & `public.support_ticket_messages`)
-- Enables organization members to submit tickets from /org/[org]/help and platform support staff
-- (`admin_certivo`, `team_certivo`, `billing_certivo`, `support_certivo`) to manage and reply in /admin/support.

create sequence if not exists public.support_ticket_no_seq start with 1001;

create or replace function private.next_support_ticket_no()
returns text
language sql
volatile
as $$
  select 'SUP-' || to_char(now() at time zone 'UTC', 'YYYYMM') || '-' ||
    lpad(nextval('public.support_ticket_no_seq')::text, 4, '0');
$$;

create table if not exists public.support_tickets (
  id             uuid primary key default gen_random_uuid(),
  ticket_no      text not null unique default private.next_support_ticket_no(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  created_by     uuid not null references auth.users(id) on delete cascade,
  category       text not null check (category in ('getting-started', 'templates', 'issuance', 'print', 'billing', 'team', 'other')),
  priority       text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status         text not null default 'open' check (status in ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  subject        text not null check (length(btrim(subject)) between 3 and 160),
  description    text not null check (length(btrim(description)) between 5 and 4000),
  last_reply_at  timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists support_tickets_tenant_status_idx
  on public.support_tickets (tenant_id, status, last_reply_at desc);

create index if not exists support_tickets_status_reply_idx
  on public.support_tickets (status, last_reply_at desc);

drop trigger if exists support_tickets_set_updated_at on public.support_tickets;
create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function private.set_updated_at();

create table if not exists public.support_ticket_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.support_tickets(id) on delete cascade,
  sender_id   uuid not null references auth.users(id) on delete cascade,
  sender_kind text not null check (sender_kind in ('customer', 'support')),
  body        text not null check (length(btrim(body)) between 1 and 4000),
  created_at  timestamptz not null default now()
);

create index if not exists support_ticket_messages_ticket_created_idx
  on public.support_ticket_messages (ticket_id, created_at asc);

-- Keep parent ticket's last_reply_at synced when a reply is added.
create or replace function private.touch_support_ticket_last_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_tickets
     set last_reply_at = new.created_at,
         status = case
           when new.sender_kind = 'support' and status = 'open' then 'in_progress'
           when new.sender_kind = 'customer' and status in ('waiting_customer', 'resolved') then 'open'
           else status
         end
   where id = new.ticket_id;
  return new;
end;
$$;

drop trigger if exists support_ticket_messages_touch_ticket on public.support_ticket_messages;
create trigger support_ticket_messages_touch_ticket
  after insert on public.support_ticket_messages
  for each row execute function private.touch_support_ticket_last_reply();

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

revoke all on public.support_tickets from anon, authenticated;
revoke all on public.support_ticket_messages from anon, authenticated;
grant select, insert, update on public.support_tickets to authenticated;
grant select, insert on public.support_ticket_messages to authenticated;
grant usage, select on sequence public.support_ticket_no_seq to authenticated;
grant all on public.support_tickets to service_role;
grant all on public.support_ticket_messages to service_role;
grant all on sequence public.support_ticket_no_seq to service_role;

-- Tickets RLS
drop policy if exists support_tickets_select_authorized on public.support_tickets;
create policy support_tickets_select_authorized on public.support_tickets
  for select to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or exists (
      select 1
      from public.tenant_members tm
      where tm.tenant_id = support_tickets.tenant_id
        and tm.user_id = auth.uid()
        and tm.status = 'active'
    )
  );

drop policy if exists support_tickets_insert_member on public.support_tickets;
create policy support_tickets_insert_member on public.support_tickets
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and status = 'open'
    and exists (
      select 1
      from public.tenant_members tm
      where tm.tenant_id = support_tickets.tenant_id
        and tm.user_id = auth.uid()
        and tm.status = 'active'
    )
  );

drop policy if exists support_tickets_update_authorized on public.support_tickets;
create policy support_tickets_update_authorized on public.support_tickets
  for update to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or (
      created_by = auth.uid()
      and exists (
        select 1
        from public.tenant_members tm
        where tm.tenant_id = support_tickets.tenant_id
          and tm.user_id = auth.uid()
          and tm.status = 'active'
      )
    )
  )
  with check (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or (
      created_by = auth.uid()
      and status in ('open', 'closed')
    )
  );

-- Messages RLS
drop policy if exists support_ticket_messages_select_authorized on public.support_ticket_messages;
create policy support_ticket_messages_select_authorized on public.support_ticket_messages
  for select to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or exists (
      select 1
      from public.support_tickets st
      join public.tenant_members tm on tm.tenant_id = st.tenant_id
      where st.id = support_ticket_messages.ticket_id
        and tm.user_id = auth.uid()
        and tm.status = 'active'
    )
  );

drop policy if exists support_ticket_messages_insert_authorized on public.support_ticket_messages;
create policy support_ticket_messages_insert_authorized on public.support_ticket_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and (
      (
        sender_kind = 'support'
        and private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      )
      or (
        sender_kind = 'customer'
        and exists (
          select 1
          from public.support_tickets st
          join public.tenant_members tm on tm.tenant_id = st.tenant_id
          where st.id = support_ticket_messages.ticket_id
            and tm.user_id = auth.uid()
            and tm.status = 'active'
        )
      )
    )
  );
