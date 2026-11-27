begin;

alter table public.loans
  add column if not exists decided_by uuid references public.profiles(id),
  add column if not exists decided_at timestamptz;

do $$
begin
  if to_regprocedure('public.review_verification_impl(uuid,boolean,text)') is null then
    alter function public.review_verification(uuid, boolean, text) rename to review_verification_impl;
  end if;
  if to_regprocedure('public.decide_loan_impl(uuid,boolean,text)') is null then
    alter function public.decide_loan(uuid, boolean, text) rename to decide_loan_impl;
  end if;
  if to_regprocedure('public.record_payment_impl(uuid,uuid,numeric,date,text)') is null then
    alter function public.record_payment(uuid, uuid, numeric, date, text) rename to record_payment_impl;
  end if;
end;
$$;

revoke all on function public.review_verification_impl(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.decide_loan_impl(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.record_payment_impl(uuid, uuid, numeric, date, text) from public, anon, authenticated;

create or replace function public.review_verification(
  target_borrower_id uuid,
  approve boolean,
  decision_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if approve is null then
    raise exception 'A verification decision is required.';
  end if;
  perform public.review_verification_impl(target_borrower_id, approve, decision_reason);
end;
$$;

create or replace function public.decide_loan(
  target_loan_id uuid,
  approve boolean,
  decision_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if approve is null then
    raise exception 'A loan decision is required.';
  end if;

  perform public.decide_loan_impl(target_loan_id, approve, decision_reason);
  update public.loans
  set decided_by = auth.uid(), decided_at = now()
  where id = target_loan_id and status in ('approved', 'rejected');
end;
$$;

create or replace function public.record_payment(
  target_loan_id uuid,
  payment_request_id uuid,
  payment_amount numeric,
  paid_on date,
  payment_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_reference text;
begin
  select reference_note into existing_reference
  from public.payments
  where request_id = payment_request_id;

  if found and existing_reference is distinct from nullif(trim(payment_reference), '') then
    raise exception 'Payment request ID was already used with a different reference.';
  end if;

  return public.record_payment_impl(
    target_loan_id,
    payment_request_id,
    payment_amount,
    paid_on,
    payment_reference
  );
end;
$$;

revoke all on function public.review_verification(uuid, boolean, text) from public;
revoke all on function public.decide_loan(uuid, boolean, text) from public;
revoke all on function public.record_payment(uuid, uuid, numeric, date, text) from public;
grant execute on function public.review_verification(uuid, boolean, text) to authenticated;
grant execute on function public.decide_loan(uuid, boolean, text) to authenticated;
grant execute on function public.record_payment(uuid, uuid, numeric, date, text) to authenticated;

commit;
