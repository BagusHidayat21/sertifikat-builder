-- Allow personal (organization-less) support tickets (`tenant_id IS NULL`).
-- Existing org tickets keep active tenant membership RLS; personal tickets are accessible only
-- to their creator (`created_by = (select auth.uid())`) and platform support roles.

alter table public.support_tickets
  alter column tenant_id drop not null;

create index if not exists support_tickets_creator_personal_idx
  on public.support_tickets (created_by, last_reply_at desc)
  where tenant_id is null;

-- Tickets RLS
drop policy if exists support_tickets_select_authorized on public.support_tickets;
create policy support_tickets_select_authorized on public.support_tickets
  for select to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or (
      tenant_id is null
      and created_by = (select auth.uid())
    )
    or (
      tenant_id is not null
      and exists (
        select 1
        from public.tenant_members tm
        where tm.tenant_id = support_tickets.tenant_id
          and tm.user_id = (select auth.uid())
          and tm.status = 'active'
      )
    )
  );

drop policy if exists support_tickets_insert_member on public.support_tickets;
create policy support_tickets_insert_member on public.support_tickets
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'open'
    and (
      tenant_id is null
      or exists (
        select 1
        from public.tenant_members tm
        where tm.tenant_id = support_tickets.tenant_id
          and tm.user_id = (select auth.uid())
          and tm.status = 'active'
      )
    )
  );

drop policy if exists support_tickets_update_authorized on public.support_tickets;
create policy support_tickets_update_authorized on public.support_tickets
  for update to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or (
      created_by = (select auth.uid())
      and (
        tenant_id is null
        or exists (
          select 1
          from public.tenant_members tm
          where tm.tenant_id = support_tickets.tenant_id
            and tm.user_id = (select auth.uid())
            and tm.status = 'active'
        )
      )
    )
  )
  with check (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
    or (
      created_by = (select auth.uid())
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
      where st.id = support_ticket_messages.ticket_id
        and (
          (st.tenant_id is null and st.created_by = (select auth.uid()))
          or (
            st.tenant_id is not null
            and exists (
              select 1
              from public.tenant_members tm
              where tm.tenant_id = st.tenant_id
                and tm.user_id = (select auth.uid())
                and tm.status = 'active'
            )
          )
        )
    )
  );

drop policy if exists support_ticket_messages_insert_authorized on public.support_ticket_messages;
create policy support_ticket_messages_insert_authorized on public.support_ticket_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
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
          where st.id = support_ticket_messages.ticket_id
            and (
              (st.tenant_id is null and st.created_by = (select auth.uid()))
              or (
                st.tenant_id is not null
                and exists (
                  select 1
                  from public.tenant_members tm
                  where tm.tenant_id = st.tenant_id
                    and tm.user_id = (select auth.uid())
                    and tm.status = 'active'
                )
              )
            )
        )
      )
    )
  );
