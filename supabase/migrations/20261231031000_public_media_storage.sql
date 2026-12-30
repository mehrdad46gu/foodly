-- Public restaurant images. Files are grouped by restaurant UUID and remain publicly readable.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'foodly-public-media',
  'foodly-public-media',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.can_manage_restaurant_media(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_folder ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      then private.has_permission(p_folder::uuid, 'menu.manage')
    else false
  end;
$$;

revoke all on function private.can_manage_restaurant_media(text) from public, anon;
grant execute on function private.can_manage_restaurant_media(text) to authenticated;

drop policy if exists foodly_media_insert on storage.objects;
drop policy if exists foodly_media_update on storage.objects;
drop policy if exists foodly_media_delete on storage.objects;

create policy foodly_media_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'foodly-public-media'
    and private.can_manage_restaurant_media((storage.foldername(name))[1])
  );

create policy foodly_media_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'foodly-public-media'
    and private.can_manage_restaurant_media((storage.foldername(name))[1])
  )
  with check (
    bucket_id = 'foodly-public-media'
    and private.can_manage_restaurant_media((storage.foldername(name))[1])
  );

create policy foodly_media_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'foodly-public-media'
    and private.can_manage_restaurant_media((storage.foldername(name))[1])
  );
