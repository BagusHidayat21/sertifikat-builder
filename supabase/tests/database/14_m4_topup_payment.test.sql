-- M4 pgTAP tests: apply_topup_payment & mark_topup_order_status RPCs exist and are service_role only.

begin;
select plan(6);

select has_function('public', 'apply_topup_payment', array['text', 'text', 'text', 'jsonb'], 'apply_topup_payment RPC exists');
select has_function('public', 'mark_topup_order_status', array['text', 'text', 'text', 'text', 'jsonb'], 'mark_topup_order_status RPC exists');

select ok(
  not has_function_privilege('authenticated', 'public.apply_topup_payment(text, text, text, jsonb)', 'EXECUTE'),
  'authenticated cannot execute apply_topup_payment'
);
select ok(
  not has_function_privilege('anon', 'public.apply_topup_payment(text, text, text, jsonb)', 'EXECUTE'),
  'anon cannot execute apply_topup_payment'
);
select ok(
  not has_function_privilege('authenticated', 'public.mark_topup_order_status(text, text, text, text, jsonb)', 'EXECUTE'),
  'authenticated cannot execute mark_topup_order_status'
);
select ok(
  not has_function_privilege('anon', 'public.mark_topup_order_status(text, text, text, text, jsonb)', 'EXECUTE'),
  'anon cannot execute mark_topup_order_status'
);

select * from finish();
rollback;
