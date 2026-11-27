begin;

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 100),
  phone text,
  address text,
  date_of_birth date,
  occupation text,
  role text not null default 'borrower' check (role in ('admin', 'borrower')),
  verification_status text not null default 'unsubmitted'
    check (verification_status in ('unsubmitted', 'pending', 'verified', 'rejected')),
  verification_rejection_reason text,
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  borrower_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null check (document_type in ('id_front', 'id_back', 'profile_photo')),
  storage_path text not null,
  uploaded_at timestamptz not null default now(),
  unique (borrower_id, document_type)
);

create table public.storage_cleanup_queue (
  storage_path text primary key,
  created_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0)
);

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  borrower_id uuid not null references public.profiles(id),
  principal numeric(12,2) not null check (principal between 1000 and 50000),
  purpose text not null check (char_length(trim(purpose)) between 3 and 500),
  term_months integer not null check (term_months in (3, 6, 12)),
  interest_rate numeric(5,4) not null default 0.1000 check (interest_rate = 0.1000),
  interest_amount numeric(12,2) not null check (interest_amount >= 0),
  total_payable numeric(12,2) not null check (total_payable > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'paid')),
  rejection_reason text,
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.installments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  installment_number integer not null check (installment_number > 0),
  due_date date not null,
  amount_due numeric(12,2) not null check (amount_due > 0),
  created_at timestamptz not null default now(),
  unique (loan_id, installment_number)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id),
  request_id uuid not null unique,
  amount numeric(12,2) not null check (amount > 0),
  payment_date date not null,
  reference_note text,
  recorded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  installment_id uuid not null references public.installments(id),
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (payment_id, installment_id)
);

create index profiles_verification_status_idx on public.profiles(verification_status);
create index verification_documents_borrower_idx on public.verification_documents(borrower_id);
create index loans_borrower_idx on public.loans(borrower_id);
create index loans_status_created_idx on public.loans(status, created_at desc);
create index installments_loan_due_idx on public.installments(loan_id, due_date);
create index payments_loan_created_idx on public.payments(loan_id, created_at desc);
create index payment_allocations_installment_idx on public.payment_allocations(installment_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, role, verification_status)
  values (
    new.id,
    case
      when char_length(trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''))) between 2 and 100
        then trim(new.raw_user_meta_data ->> 'full_name')
      when char_length(split_part(coalesce(new.email, ''), '@', 1)) between 2 and 100
        then split_part(new.email, '@', 1)
      else 'User ' || left(new.id::text, 8)
    end,
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    'borrower',
    'unsubmitted'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- The project owner creates exactly one Auth user before setup. That existing
-- account is the initial admin; every user created after setup is a borrower.
lock table auth.users in share row exclusive mode;

do $$
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Expected exactly one existing Auth user for initial admin setup.';
  end if;
end
$$;

insert into public.profiles (id, full_name, phone, role, verification_status)
select
  id,
  case
    when char_length(trim(coalesce(raw_user_meta_data ->> 'full_name', ''))) between 2 and 100
      then trim(raw_user_meta_data ->> 'full_name')
    when char_length(split_part(coalesce(email, ''), '@', 1)) between 2 and 100
      then split_part(email, '@', 1)
    else 'User ' || left(id::text, 8)
  end,
  nullif(trim(raw_user_meta_data ->> 'phone'), ''),
  'admin',
  'unsubmitted'
from auth.users
on conflict (id) do nothing;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

revoke all on function public.current_user_role() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.verification_documents enable row level security;
alter table public.storage_cleanup_queue enable row level security;
alter table public.loans enable row level security;
alter table public.installments enable row level security;
alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;

create policy profiles_select_own_or_admin on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());

create policy profiles_update_own on public.profiles
for update to authenticated
using (
  id = auth.uid()
  and role = 'borrower'
  and verification_status in ('unsubmitted', 'rejected')
)
with check (
  id = auth.uid()
  and role = 'borrower'
  and verification_status in ('unsubmitted', 'rejected')
);

create policy verification_documents_select_own_or_admin on public.verification_documents
for select to authenticated
using (borrower_id = auth.uid() or public.is_admin());

create policy verification_documents_insert_own on public.verification_documents
for insert to authenticated
with check (
  borrower_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and verification_status in ('unsubmitted', 'rejected')
  )
);

create policy verification_documents_update_own on public.verification_documents
for update to authenticated
using (
  borrower_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and verification_status in ('unsubmitted', 'rejected')
  )
)
with check (borrower_id = auth.uid());

create policy verification_documents_delete_own on public.verification_documents
for delete to authenticated
using (
  borrower_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and verification_status in ('unsubmitted', 'rejected')
  )
);

create policy loans_select_own_or_admin on public.loans
for select to authenticated
using (borrower_id = auth.uid() or public.is_admin());

create policy installments_select_own_or_admin on public.installments
for select to authenticated
using (
  public.is_admin()
  or exists (select 1 from public.loans where loans.id = installments.loan_id and loans.borrower_id = auth.uid())
);

create policy payments_select_own_or_admin on public.payments
for select to authenticated
using (
  public.is_admin()
  or exists (select 1 from public.loans where loans.id = payments.loan_id and loans.borrower_id = auth.uid())
);

create policy payment_allocations_select_own_or_admin on public.payment_allocations
for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.installments
    join public.loans on loans.id = installments.loan_id
    where installments.id = payment_allocations.installment_id
      and loans.borrower_id = auth.uid()
  )
);

revoke all on all tables in schema public from anon;
revoke all on public.profiles from authenticated;
revoke all on public.verification_documents from authenticated;
revoke all on public.storage_cleanup_queue from authenticated;
revoke all on public.loans from authenticated;
revoke all on public.installments from authenticated;
revoke all on public.payments from authenticated;
revoke all on public.payment_allocations from authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, address, date_of_birth, occupation, updated_at) on public.profiles to authenticated;
grant select on public.verification_documents to authenticated;
grant select on public.loans, public.installments, public.payments, public.payment_allocations to authenticated;

create or replace function public.register_verification_document(
  target_borrower_id uuid,
  requested_document_type text,
  requested_storage_path text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  document_count integer;
  old_path text;
begin
  select verification_status into current_status
  from public.profiles
  where id = target_borrower_id and role = 'borrower'
  for update;

  if current_status not in ('unsubmitted', 'rejected') then
    raise exception 'Documents cannot be changed in the current verification state.';
  end if;

  if requested_document_type not in ('id_front', 'id_back', 'profile_photo') then
    raise exception 'Invalid document type.';
  end if;

  if requested_storage_path not like target_borrower_id::text || '/' || requested_document_type || '/%' then
    raise exception 'Invalid document storage path.';
  end if;

  if not exists (
    select 1 from storage.objects
    where bucket_id = 'borrower-verification'
      and name = requested_storage_path
      and metadata ->> 'mimetype' = 'image/jpeg'
      and coalesce((metadata ->> 'size')::bigint, 0) between 1 and 5242880
  ) then
    raise exception 'Uploaded object was not found.';
  end if;

  select storage_path into old_path
  from public.verification_documents
  where borrower_id = target_borrower_id and document_type = requested_document_type;

  insert into public.verification_documents (
    borrower_id, document_type, storage_path, uploaded_at
  ) values (
    target_borrower_id, requested_document_type, requested_storage_path, now()
  )
  on conflict (borrower_id, document_type) do update
  set storage_path = excluded.storage_path, uploaded_at = now();

  return old_path;
end;
$$;

create or replace function public.submit_verification()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_record public.profiles%rowtype;
  document_count integer;
begin
  select * into profile_record
  from public.profiles
  where id = auth.uid()
  for update;

  if profile_record.id is null or profile_record.role <> 'borrower' then
    raise exception 'Borrower profile not found.';
  end if;

  if profile_record.verification_status not in ('unsubmitted', 'rejected') then
    raise exception 'Verification cannot be submitted in its current state.';
  end if;

  if nullif(trim(profile_record.full_name), '') is null
    or nullif(trim(profile_record.phone), '') is null
    or nullif(trim(profile_record.address), '') is null
    or profile_record.date_of_birth is null then
    raise exception 'Complete all required profile fields.';
  end if;

  if profile_record.date_of_birth > (now() at time zone 'Asia/Manila')::date - interval '18 years'
    or profile_record.date_of_birth < (now() at time zone 'Asia/Manila')::date - interval '100 years' then
    raise exception 'Borrower must be between 18 and 100 years old.';
  end if;

  select count(distinct document_type) into document_count
  from public.verification_documents documents
  join storage.objects objects
    on objects.bucket_id = 'borrower-verification'
   and objects.name = documents.storage_path
  where documents.borrower_id = auth.uid();

  if document_count <> 3 then
    raise exception 'All three verification images are required.';
  end if;

  update public.profiles
  set verification_status = 'pending',
      verification_rejection_reason = null,
      verified_by = null,
      verified_at = null,
      updated_at = now()
  where id = auth.uid();
end;
$$;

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
declare
  current_status text;
  document_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  select verification_status into current_status
  from public.profiles
  where id = target_borrower_id and role = 'borrower'
  for update;

  if current_status is null then
    raise exception 'Borrower not found.';
  end if;

  if current_status <> 'pending' then
    raise exception 'Only pending verification requests can be reviewed.';
  end if;

  if not approve and nullif(trim(decision_reason), '') is null then
    raise exception 'A rejection reason is required.';
  end if;

  if approve then
    select count(distinct documents.document_type) into document_count
    from public.verification_documents documents
    join storage.objects objects
      on objects.bucket_id = 'borrower-verification'
     and objects.name = documents.storage_path
    where documents.borrower_id = target_borrower_id;

    if document_count <> 3 then
      raise exception 'All three verification objects must exist before approval.';
    end if;
  end if;

  update public.profiles
  set verification_status = case when approve then 'verified' else 'rejected' end,
      verification_rejection_reason = case when approve then null else trim(decision_reason) end,
      verified_by = auth.uid(),
      verified_at = now(),
      updated_at = now()
  where id = target_borrower_id;
end;
$$;

create or replace function public.submit_loan(
  requested_principal numeric,
  requested_purpose text,
  requested_term_months integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  borrower_status text;
  normalized_principal numeric(12,2);
  calculated_interest numeric(12,2);
  loan_id uuid;
begin
  select verification_status into borrower_status
  from public.profiles
  where id = auth.uid() and role = 'borrower'
  for update;

  if borrower_status <> 'verified' then
    raise exception 'Only verified borrowers may apply for a loan.';
  end if;

  normalized_principal := round(requested_principal, 2);
  if normalized_principal < 1000 or normalized_principal > 50000 then
    raise exception 'Principal must be between PHP 1,000 and PHP 50,000.';
  end if;

  if requested_term_months not in (3, 6, 12) then
    raise exception 'Invalid loan term.';
  end if;

  if char_length(trim(requested_purpose)) not between 3 and 500 then
    raise exception 'Purpose must contain 3 to 500 characters.';
  end if;

  calculated_interest := round(normalized_principal * 0.10, 2);

  insert into public.loans (
    borrower_id, principal, purpose, term_months, interest_rate,
    interest_amount, total_payable, status
  ) values (
    auth.uid(), normalized_principal, trim(requested_purpose), requested_term_months, 0.1000,
    calculated_interest, normalized_principal + calculated_interest, 'pending'
  )
  returning id into loan_id;

  return loan_id;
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
declare
  loan_record public.loans%rowtype;
  business_date date := (now() at time zone 'Asia/Manila')::date;
  total_centavos bigint;
  regular_centavos bigint;
  remainder_centavos bigint;
  installment_index integer;
  installment_centavos bigint;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  select * into loan_record
  from public.loans
  where id = target_loan_id
  for update;

  if loan_record.id is null then
    raise exception 'Loan application not found.';
  end if;

  if loan_record.status <> 'pending' then
    raise exception 'Only pending applications can be decided.';
  end if;

  if not approve and nullif(trim(decision_reason), '') is null then
    raise exception 'A rejection reason is required.';
  end if;

  if not approve then
    update public.loans
    set status = 'rejected', rejection_reason = trim(decision_reason)
    where id = target_loan_id;
    return;
  end if;

  if not exists (
    select 1 from public.profiles
    where id = loan_record.borrower_id and verification_status = 'verified'
  ) then
    raise exception 'Borrower is no longer verified.';
  end if;

  update public.loans
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), rejection_reason = null
  where id = target_loan_id;

  total_centavos := round(loan_record.total_payable * 100)::bigint;
  regular_centavos := total_centavos / loan_record.term_months;
  remainder_centavos := total_centavos - (regular_centavos * loan_record.term_months);

  for installment_index in 1..loan_record.term_months loop
    installment_centavos := regular_centavos;
    if installment_index = loan_record.term_months then
      installment_centavos := installment_centavos + remainder_centavos;
    end if;

    insert into public.installments (
      loan_id, installment_number, due_date, amount_due
    ) values (
      target_loan_id,
      installment_index,
      (business_date + make_interval(months => installment_index))::date,
      installment_centavos::numeric / 100
    );
  end loop;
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
  loan_record public.loans%rowtype;
  existing_payment public.payments%rowtype;
  business_date date := (now() at time zone 'Asia/Manila')::date;
  normalized_amount numeric(12,2);
  paid_total numeric(12,2);
  outstanding numeric(12,2);
  remaining numeric(12,2);
  installment_record record;
  installment_paid numeric(12,2);
  allocation numeric(12,2);
  new_payment_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  normalized_amount := round(payment_amount, 2);
  if normalized_amount <= 0 then
    raise exception 'Payment amount must be positive.';
  end if;

  if paid_on is null or paid_on > business_date then
    raise exception 'Payment date cannot be in the future.';
  end if;

  select * into loan_record
  from public.loans
  where id = target_loan_id
  for update;

  select * into existing_payment
  from public.payments
  where request_id = payment_request_id;

  if existing_payment.id is not null then
    if existing_payment.loan_id <> target_loan_id
      or existing_payment.amount <> normalized_amount
      or existing_payment.payment_date <> paid_on then
      raise exception 'Payment request ID was already used for different details.';
    end if;
    return existing_payment.id;
  end if;

  if loan_record.id is null or loan_record.status <> 'approved' then
    raise exception 'Payments can only be recorded against approved loans.';
  end if;

  if paid_on < (loan_record.approved_at at time zone 'Asia/Manila')::date then
    raise exception 'Payment date cannot precede loan approval.';
  end if;

  select coalesce(sum(amount), 0) into paid_total
  from public.payments
  where loan_id = target_loan_id;

  outstanding := loan_record.total_payable - paid_total;
  if normalized_amount > outstanding then
    raise exception 'Payment exceeds the outstanding balance.';
  end if;

  insert into public.payments (
    loan_id, request_id, amount, payment_date, reference_note, recorded_by
  ) values (
    target_loan_id, payment_request_id, normalized_amount, paid_on,
    nullif(trim(payment_reference), ''), auth.uid()
  ) returning id into new_payment_id;

  remaining := normalized_amount;
  for installment_record in
    select id, amount_due
    from public.installments
    where loan_id = target_loan_id
    order by installment_number
    for update
  loop
    select coalesce(sum(amount), 0) into installment_paid
    from public.payment_allocations
    where installment_id = installment_record.id;

    if installment_paid < installment_record.amount_due and remaining > 0 then
      allocation := least(remaining, installment_record.amount_due - installment_paid);
      insert into public.payment_allocations (payment_id, installment_id, amount)
      values (new_payment_id, installment_record.id, allocation);
      remaining := remaining - allocation;
    end if;
  end loop;

  if remaining <> 0 then
    raise exception 'Payment allocation failed.';
  end if;

  if normalized_amount = outstanding then
    update public.loans set status = 'paid' where id = target_loan_id;
  end if;

  return new_payment_id;
end;
$$;

revoke all on function public.submit_verification() from public;
revoke all on function public.register_verification_document(uuid, text, text) from public;
revoke all on function public.review_verification(uuid, boolean, text) from public;
revoke all on function public.submit_loan(numeric, text, integer) from public;
revoke all on function public.decide_loan(uuid, boolean, text) from public;
revoke all on function public.record_payment(uuid, uuid, numeric, date, text) from public;

grant execute on function public.submit_verification() to authenticated;
grant execute on function public.register_verification_document(uuid, text, text) to service_role;
grant execute on function public.review_verification(uuid, boolean, text) to authenticated;
grant execute on function public.submit_loan(numeric, text, integer) to authenticated;
grant execute on function public.decide_loan(uuid, boolean, text) to authenticated;
grant execute on function public.record_payment(uuid, uuid, numeric, date, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'borrower-verification',
  'borrower-verification',
  false,
  5242880,
  array['image/jpeg']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy verification_storage_select_own_or_admin on storage.objects
for select to authenticated
using (
  bucket_id = 'borrower-verification'
  and (
    public.is_admin()
    or (
      (storage.foldername(name))[1] = auth.uid()::text
      and exists (
        select 1 from public.verification_documents
        where borrower_id = auth.uid() and storage_path = name
      )
    )
  )
);

commit;
