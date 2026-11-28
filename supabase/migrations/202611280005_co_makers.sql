begin;

-- Existing applications keep their original terms. Enforce the rule for new loans.
alter table public.loans add column co_maker_required boolean not null default false;

create table public.co_maker_requests (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id),
  co_maker_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'replaced')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index co_maker_current_request_idx on public.co_maker_requests (loan_id) where status <> 'replaced';
create index co_maker_invitee_idx on public.co_maker_requests (co_maker_id, status);
alter table public.co_maker_requests enable row level security;
revoke all on public.co_maker_requests from public, anon, authenticated;

-- Private helper. Callers serialize changes that can affect co-maker eligibility.
create function public.assert_co_maker_eligible(candidate uuid, applicant uuid, for_loan uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if candidate is null or candidate = applicant or not exists (
    select 1 from public.profiles p where p.id = candidate and p.role = 'borrower' and p.verification_status = 'verified' for update
  ) or not exists (
    select 1 from public.loans l where l.borrower_id = candidate and l.status = 'paid'
  ) or exists (
    select 1 from public.loans l where l.borrower_id = candidate and l.status in ('pending', 'approved')
  ) or exists (
    select 1 from public.loans l join public.installments i on i.loan_id = l.id
    where l.borrower_id = candidate and l.status = 'paid'
      and i.due_date <= (now() at time zone 'Asia/Manila')::date
      and i.amount_due > (
        select coalesce(sum(a.amount), 0) from public.payment_allocations a
        join public.payments p on p.id = a.payment_id
        where a.installment_id = i.id and p.payment_date <= i.due_date
      )
  ) or exists (
    select 1 from public.co_maker_requests r join public.loans l on l.id = r.loan_id
    where r.co_maker_id = candidate and r.status = 'accepted' and l.status in ('pending', 'approved')
      and r.loan_id is distinct from for_loan
  ) then
    raise exception using errcode = 'FC001', message = 'This co-maker is not eligible.';
  end if;
end;
$$;

create function public.invite_co_maker(target_loan_id uuid, co_maker_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  candidate uuid;
  target public.loans%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  select * into target from public.loans l where l.id = target_loan_id and l.borrower_id = auth.uid() for update;
  if not found or target.status <> 'pending' or not target.co_maker_required then
    raise exception using errcode = 'FC004', message = 'This loan cannot receive a co-maker invitation.';
  end if;
  select u.id into candidate from auth.users u where lower(u.email) = lower(trim(co_maker_email));
  perform public.assert_co_maker_eligible(candidate, target.borrower_id, target.id);
  update public.co_maker_requests r set status = 'replaced'
    where r.loan_id = target.id and r.status <> 'replaced';
  insert into public.co_maker_requests (loan_id, co_maker_id) values (target.id, candidate);
end;
$$;

alter function public.submit_loan(numeric, text, integer) rename to submit_loan_before_co_makers;

create function public.submit_loan_with_co_maker(
  requested_principal numeric, requested_purpose text, requested_term_months integer, co_maker_email text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_loan uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'borrower' and verification_status = 'verified') then
    raise exception 'Only verified borrowers may apply for a loan.';
  end if;
  if exists (
    select 1 from public.co_maker_requests r join public.loans l on l.id = r.loan_id
    where r.co_maker_id = auth.uid() and r.status = 'accepted' and l.status in ('pending', 'approved')
  ) then
    raise exception using errcode = 'FC005', message = 'Finish your current co-maker commitment before applying for a loan.';
  end if;
  if round(requested_principal, 2) > 10000 and nullif(trim(co_maker_email), '') is null then
    raise exception using errcode = 'FC002', message = 'A co-maker is required above PHP 10,000.';
  end if;
  new_loan := public.submit_loan_before_co_makers(requested_principal, requested_purpose, requested_term_months);
  if round(requested_principal, 2) > 10000 then
    update public.loans set co_maker_required = true where id = new_loan;
    perform public.invite_co_maker(new_loan, co_maker_email);
  end if;
  return new_loan;
end;
$$;

-- Keep the original entry point for older clients, with the same enforcement.
create function public.submit_loan(requested_principal numeric, requested_purpose text, requested_term_months integer)
returns uuid language sql security invoker set search_path = '' as $$
  select public.submit_loan_with_co_maker(requested_principal, requested_purpose, requested_term_months, null);
$$;

create function public.respond_to_co_maker_request(request_id uuid, accept_request boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  invitation public.co_maker_requests%rowtype;
  target public.loans%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  select * into invitation from public.co_maker_requests r where r.id = request_id and r.co_maker_id = auth.uid() for update;
  if not found or invitation.status <> 'pending' or accept_request is null then
    raise exception using errcode = 'FC004', message = 'This invitation is no longer available.';
  end if;
  select * into target from public.loans l where l.id = invitation.loan_id for update;
  if target.status <> 'pending' then
    raise exception using errcode = 'FC004', message = 'This invitation is no longer available.';
  end if;
  if accept_request then
    perform public.assert_co_maker_eligible(invitation.co_maker_id, target.borrower_id, target.id);
  end if;
  update public.co_maker_requests set status = case when accept_request then 'accepted' else 'declined' end,
    responded_at = now() where id = request_id;
end;
$$;

alter function public.decide_loan(uuid, boolean, text) rename to decide_loan_before_co_makers;

create function public.decide_loan(target_loan_id uuid, approve boolean, decision_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.loans%rowtype;
  candidate uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  select * into target from public.loans l where l.id = target_loan_id for update;
  if approve and target.status = 'pending' and target.co_maker_required then
    select r.co_maker_id into candidate from public.co_maker_requests r where r.loan_id = target.id and r.status = 'accepted';
    if candidate is null then
      raise exception using errcode = 'FC003', message = 'Co-maker consent is required before approval.';
    end if;
    perform public.assert_co_maker_eligible(candidate, target.borrower_id, target.id);
  end if;
  perform public.decide_loan_before_co_makers(target_loan_id, approve, decision_reason);
end;
$$;

-- Only the people involved and admins can see the invitation and the limited loan terms.
create function public.list_co_maker_requests(target_loan_id uuid default null, include_sent boolean default false)
returns table (id uuid, loan_id uuid, applicant_name text, co_maker_name text, principal numeric,
  total_payable numeric, term_months integer, purpose text, status text, loan_status text, created_at timestamptz, incoming boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, l.id, a.full_name, c.full_name, l.principal, l.total_payable, l.term_months, l.purpose,
    r.status, l.status, r.created_at, r.co_maker_id = auth.uid()
  from public.co_maker_requests r
  join public.loans l on l.id = r.loan_id
  join public.profiles a on a.id = l.borrower_id
  join public.profiles c on c.id = r.co_maker_id
  where r.status <> 'replaced' and (
    (target_loan_id is null and (r.co_maker_id = auth.uid() or (include_sent and l.borrower_id = auth.uid()))) or
    (l.id = target_loan_id and (l.borrower_id = auth.uid() or public.is_admin()))
  ) order by (r.status = 'pending' and l.status = 'pending') desc, r.created_at desc, r.id desc limit 50;
$$;

revoke all on function public.assert_co_maker_eligible(uuid, uuid, uuid),
  public.submit_loan_before_co_makers(numeric, text, integer), public.decide_loan_before_co_makers(uuid, boolean, text)
  from public, anon, authenticated;
revoke all on function public.invite_co_maker(uuid, text), public.respond_to_co_maker_request(uuid, boolean),
  public.submit_loan(numeric, text, integer), public.submit_loan_with_co_maker(numeric, text, integer, text),
  public.decide_loan(uuid, boolean, text), public.list_co_maker_requests(uuid, boolean) from public, anon, authenticated;
grant execute on function public.invite_co_maker(uuid, text), public.respond_to_co_maker_request(uuid, boolean),
  public.submit_loan(numeric, text, integer), public.submit_loan_with_co_maker(numeric, text, integer, text),
  public.decide_loan(uuid, boolean, text), public.list_co_maker_requests(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
