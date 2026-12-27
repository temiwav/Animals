-- Supabase Storage bucket for animal catalogue photographs.
-- Objects are organised as {species}s/{breed-slug}/{animal-slug}/{file}.{ext}
-- (e.g. dogs/german-shepherd/max/abc123.jpg). Catalogue images are PUBLIC read
-- (they're already publicly listed in animal_images under RLS); writes are
-- restricted to staff via the existing RBAC function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'animal-images', 'animal-images', true,
  8388608, -- 8 MB, mirrors client-side MAX_IMAGE_BYTES
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Public catalogue read.
create policy animal_images_public_read on storage.objects
  for select to public
  using (bucket_id = 'animal-images');

-- Staff-only writes (superAdmin/storeManager/veterinarian per is_staff()).
create policy animal_images_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'animal-images' and public.is_staff());
create policy animal_images_staff_update on storage.objects
  for update to authenticated
  using (bucket_id = 'animal-images' and public.is_staff());
create policy animal_images_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'animal-images' and public.is_staff());

-- Provenance columns for organised storage + media-library search.
alter table public.animal_images add column if not exists "storagePath" text;
alter table public.animal_images add column if not exists "originalName" text;
alter table public.animal_images add column if not exists "contentType" text;
alter table public.animal_images add column if not exists "sizeBytes" bigint;
create index if not exists animal_images_storage_idx on public.animal_images("storagePath");
