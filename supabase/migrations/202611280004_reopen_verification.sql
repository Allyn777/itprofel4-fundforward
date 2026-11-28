begin;

alter table public.profiles add column if not exists verification_reopened_at timestamptz;

create table if not exists public.verification_reopen_audit (
  id uuid primary key default gen_random_uuid(),
  borrower_id uuid not null references public.profiles(id),
  reopened_by uuid not null references public.profiles(id),
  reason text not null check (char_length(trim(reason)) between 3 and 500),
  reopened_at timestamptz not null default now()
);

alter table public.verification_reopen_audit enable row level security;

drop policy if exists verification_reopen_audit_admin_select on public.verification_reopen_audit;
create policy verification_reopen_audit_admin_select on public.verification_reopen_audit
for select to authenticated using (public.is_admin());

revoke all on public.verification_reopen_audit from anon, authenticated;
grant select on public.verification_reopen_audit to authenticated;

create or replace function public.reopen_verification(
  target_borrower_id uuid,
  reopen_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if nullif(trim(reopen_reason), '') is null or char_length(trim(reopen_reason)) not between 3 and 500 then
    raise exception 'A reason between 3 and 500 characters is required.';
  end if;

  select verification_status into current_status
  from public.profiles
  where id = target_borrower_id and role = 'borrower'
  for update;

  if current_status is null then
    raise exception 'Borrower not found.';
  end if;
  if current_status <> 'verified' then
    raise exception 'Only an approved verification can be reopened.';
  end if;
  if exists (
    select 1 from public.loans
    where borrower_id = target_borrower_id
      and status in ('pending', 'approved', 'paid')
  ) then
    raise exception using errcode = 'FF001', message = 'Verification cannot be reopened while the borrower has a pending, active, or paid loan.';
  end if;

  update public.profiles
  set verification_status = 'pending',
      verification_rejection_reason = null,
      verified_by = null,
      verified_at = null,
      verification_reopened_at = now(),
      updated_at = now()
  where id = target_borrower_id;

  insert into public.verification_reopen_audit (borrower_id, reopened_by, reason)
  values (target_borrower_id, auth.uid(), trim(reopen_reason));
end;
$$;

revoke all on function public.reopen_verification(uuid, text) from public;
grant execute on function public.reopen_verification(uuid, text) to authenticated;

commit;
