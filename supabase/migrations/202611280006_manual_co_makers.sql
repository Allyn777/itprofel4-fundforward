begin;

create table public.manual_co_maker_history (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  lender text not null,
  prior_amount numeric(12,2) not null check (prior_amount > 0),
  started_on date not null,
  settled_on date not null check (settled_on >= started_on),
  evidence_reference text not null,
  verified_by uuid not null references public.profiles(id),
  verified_at timestamptz not null default now()
);

create table public.manual_co_maker_applications (
  loan_id uuid primary key references public.loans(id),
  full_name text not null,
  phone text not null,
  relationship text not null,
  history_id uuid references public.manual_co_maker_history(id),
  consent_confirmed_by uuid references public.profiles(id),
  consent_reference text,
  consent_confirmed_at timestamptz
);

create index manual_co_maker_history_identity_idx on public.manual_co_maker_history (lower(full_name), phone);
alter table public.manual_co_maker_history enable row level security;
alter table public.manual_co_maker_applications enable row level security;
revoke all on public.manual_co_maker_history, public.manual_co_maker_applications from public, anon, authenticated;

create function public.submit_loan_with_manual_co_maker(
  requested_principal numeric, requested_purpose text, requested_term_months integer,
  maker_name text, maker_phone text, maker_relationship text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_loan uuid;
  normalized_phone text := regexp_replace(maker_phone, '[^0-9]', '', 'g');
begin
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'borrower' and p.verification_status = 'verified' for update) then
    raise exception 'Only verified borrowers may apply for a loan.';
  end if;
  if exists (select 1 from public.co_maker_requests r join public.loans l on l.id = r.loan_id
    where r.co_maker_id = auth.uid() and r.status = 'accepted' and l.status in ('pending','approved')) then
    raise exception using errcode = 'FC005', message = 'Finish your co-maker commitment before applying.';
  end if;
  if round(requested_principal, 2) is null or round(requested_principal, 2) <= 10000
    or coalesce(char_length(trim(maker_name)), 0) not between 2 and 100
    or coalesce(char_length(normalized_phone), 0) not between 7 and 15
    or coalesce(char_length(trim(maker_relationship)), 0) not between 2 and 100 then
    raise exception using errcode = 'FC006', message = 'Invalid manual co-maker details.';
  end if;
  new_loan := public.submit_loan_before_co_makers(requested_principal, requested_purpose, requested_term_months);
  update public.loans set co_maker_required = true where id = new_loan;
  insert into public.manual_co_maker_applications (loan_id, full_name, phone, relationship)
    values (new_loan, trim(maker_name), normalized_phone, trim(maker_relationship));
  return new_loan;
end;
$$;

alter function public.invite_co_maker(uuid, text) rename to invite_digital_co_maker;
create function public.invite_co_maker(target_loan_id uuid, co_maker_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  if exists (select 1 from public.manual_co_maker_applications m where m.loan_id = target_loan_id) then
    raise exception using errcode = 'FC004', message = 'This loan uses a manual co-maker.';
  end if;
  perform public.invite_digital_co_maker(target_loan_id, co_maker_email);
end;
$$;

create function public.get_manual_co_maker(target_loan_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('full_name', m.full_name, 'status', l.status,
    'verified', m.history_id is not null, 'phone', case when public.is_admin() then m.phone end,
    'relationship', m.relationship, 'eligible_history', case when public.is_admin() and l.status = 'pending' and m.history_id is null then (
      select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'lender', h.lender, 'reference', h.evidence_reference, 'settled_on', h.settled_on)), '[]'::jsonb)
      from (select * from public.manual_co_maker_history where lower(full_name) = lower(m.full_name) and phone = m.phone order by verified_at desc limit 20) h
    ) else '[]'::jsonb end)
  from public.manual_co_maker_applications m join public.loans l on l.id = m.loan_id
  where m.loan_id = target_loan_id and (l.borrower_id = auth.uid() or public.is_admin());
$$;

create function public.verify_manual_co_maker(target_loan_id uuid, existing_history_id uuid,
  prior_lender text, prior_principal numeric, prior_started date, prior_settled date,
  evidence_ref text, consent_ref text, checked_good_standing boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.loans%rowtype;
  maker public.manual_co_maker_applications%rowtype;
  chosen_history uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  select * into target from public.loans where id = target_loan_id for update;
  select * into maker from public.manual_co_maker_applications where loan_id = target_loan_id for update;
  if not found or target.status <> 'pending' or maker.history_id is not null then
    raise exception using errcode = 'FC004', message = 'This co-maker cannot be verified now.';
  end if;
  if checked_good_standing is distinct from true or coalesce(char_length(trim(consent_ref)), 0) not between 3 and 200 then
    raise exception using errcode = 'FC006', message = 'Good standing and consent are required.';
  end if;
  if exists (select 1 from public.profiles p where p.id = target.borrower_id and lower(trim(p.full_name)) = lower(maker.full_name)
    and regexp_replace(p.phone, '[^0-9]', '', 'g') = maker.phone) then
    raise exception using errcode = 'FC006', message = 'The applicant cannot be their own co-maker.';
  end if;
  if exists (select 1 from public.manual_co_maker_applications m join public.loans l on l.id = m.loan_id
    where m.history_id is not null and lower(m.full_name) = lower(maker.full_name) and m.phone = maker.phone
      and l.status in ('pending', 'approved') and l.id <> target_loan_id) then
    raise exception using errcode = 'FC008', message = 'This manual co-maker already has an open commitment.';
  end if;
  if existing_history_id is not null then
    select h.id into chosen_history from public.manual_co_maker_history h where h.id = existing_history_id
      and lower(h.full_name) = lower(maker.full_name) and h.phone = maker.phone;
    if not found then raise exception using errcode = 'FC006', message = 'The saved history does not match this co-maker.'; end if;
  else
    if coalesce(char_length(trim(prior_lender)), 0) not between 2 and 120
      or prior_principal is null or prior_principal = 'NaN'::numeric or prior_principal <= 0 or prior_principal > 9999999999.99
      or prior_started is null or prior_settled is null or prior_settled < prior_started
      or prior_settled > (now() at time zone 'Asia/Manila')::date
      or coalesce(char_length(trim(evidence_ref)), 0) not between 3 and 200 then
      raise exception using errcode = 'FC006', message = 'Complete the prior loan and evidence details.';
    end if;
    insert into public.manual_co_maker_history (full_name, phone, lender, prior_amount, started_on, settled_on, evidence_reference, verified_by)
      values (maker.full_name, maker.phone, trim(prior_lender), prior_principal, prior_started, prior_settled, trim(evidence_ref), auth.uid())
      returning id into chosen_history;
  end if;
  update public.manual_co_maker_applications set history_id = chosen_history, consent_reference = trim(consent_ref),
    consent_confirmed_by = auth.uid(), consent_confirmed_at = now() where loan_id = target_loan_id;
end;
$$;

alter function public.decide_loan(uuid, boolean, text) rename to decide_loan_with_digital_co_makers;
create function public.decide_loan(target_loan_id uuid, approve boolean, decision_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  maker public.manual_co_maker_applications%rowtype;
begin
  if not public.is_admin() then raise exception 'Admin access required.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(72814, 1);
  select * into maker from public.manual_co_maker_applications where loan_id = target_loan_id;
  if found then
    if approve and (maker.history_id is null or maker.consent_confirmed_at is null) then
      raise exception using errcode = 'FC007', message = 'Verify the hard-copy repayment record and signed consent before approval.';
    end if;
    perform public.decide_loan_before_co_makers(target_loan_id, approve, decision_reason);
  else
    perform public.decide_loan_with_digital_co_makers(target_loan_id, approve, decision_reason);
  end if;
end;
$$;

revoke all on function public.invite_digital_co_maker(uuid,text), public.decide_loan_with_digital_co_makers(uuid,boolean,text) from public, anon, authenticated;
revoke all on function public.submit_loan_with_manual_co_maker(numeric,text,integer,text,text,text),
  public.invite_co_maker(uuid,text), public.get_manual_co_maker(uuid), public.decide_loan(uuid,boolean,text),
  public.verify_manual_co_maker(uuid,uuid,text,numeric,date,date,text,text,boolean) from public, anon, authenticated;
grant execute on function public.submit_loan_with_manual_co_maker(numeric,text,integer,text,text,text),
  public.invite_co_maker(uuid,text), public.get_manual_co_maker(uuid), public.decide_loan(uuid,boolean,text),
  public.verify_manual_co_maker(uuid,uuid,text,numeric,date,date,text,text,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
