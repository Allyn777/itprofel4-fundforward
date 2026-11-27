begin;

-- Classroom deployment: borrowers upload directly with their authenticated
-- session. Private Storage RLS limits writes to the borrower's UUID folder.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png']
where id = 'borrower-verification';

drop function if exists public.register_verification_document(uuid, text, text);

create or replace function public.register_verification_document(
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
  old_path text;
begin
  select verification_status into current_status
  from public.profiles
  where id = auth.uid() and role = 'borrower'
  for update;

  if current_status not in ('unsubmitted', 'rejected') then
    raise exception 'Documents cannot be changed in the current verification state.';
  end if;

  if requested_document_type not in ('id_front', 'id_back', 'profile_photo') then
    raise exception 'Invalid document type.';
  end if;

  if requested_storage_path not like auth.uid()::text || '/' || requested_document_type || '/%' then
    raise exception 'Invalid document storage path.';
  end if;

  if not exists (
    select 1
    from storage.objects
    where bucket_id = 'borrower-verification'
      and name = requested_storage_path
      and owner_id = auth.uid()::text
  ) then
    raise exception 'Uploaded verification image was not found.';
  end if;

  select storage_path into old_path
  from public.verification_documents
  where borrower_id = auth.uid() and document_type = requested_document_type;

  insert into public.verification_documents (
    borrower_id, document_type, storage_path, uploaded_at
  ) values (
    auth.uid(), requested_document_type, requested_storage_path, now()
  )
  on conflict (borrower_id, document_type) do update
  set storage_path = excluded.storage_path, uploaded_at = now();

  return old_path;
end;
$$;

revoke all on function public.register_verification_document(text, text) from public;
grant execute on function public.register_verification_document(text, text) to authenticated;

drop policy if exists verification_storage_insert_own on storage.objects;
drop policy if exists verification_storage_delete_own on storage.objects;
drop policy if exists verification_storage_select_own_or_admin on storage.objects;

create policy verification_storage_select_own_or_admin on storage.objects
for select to authenticated
using (
  bucket_id = 'borrower-verification'
  and (
    public.is_admin()
    or (
      (storage.foldername(name))[1] = auth.uid()::text
      and (
        exists (
          select 1
          from public.verification_documents
          where borrower_id = auth.uid() and storage_path = name
        )
        or exists (
          select 1
          from public.profiles
          where id = auth.uid()
            and role = 'borrower'
            and verification_status in ('unsubmitted', 'rejected')
        )
      )
    )
  )
);

create policy verification_storage_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'borrower-verification'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('id_front', 'id_back', 'profile_photo')
  and exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'borrower'
      and verification_status in ('unsubmitted', 'rejected')
  )
);

create policy verification_storage_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'borrower-verification'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'borrower'
      and verification_status in ('unsubmitted', 'rejected')
  )
);

-- The cleanup queue belonged to the server-only upload design and is no
-- longer needed. Borrowers can clean their own untracked objects only while
-- verification remains editable; admins retain review access to the bucket.
drop table if exists public.storage_cleanup_queue;

commit;
