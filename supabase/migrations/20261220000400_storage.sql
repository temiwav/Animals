-- PawMart Phase 2 — storage buckets & policies

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('animal-images',  'animal-images',  true,  10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  ('animal-videos',  'animal-videos',  true,  104857600, array['video/mp4','video/webm']),
  ('medical-docs',   'medical-docs',   false, 20971520, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('profile-images', 'profile-images', true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('business-assets','business-assets',true,  10485760, array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do nothing;

-- animal-images / animal-videos: public read (bucket public), staff write.
create policy animal_media_read on storage.objects
  for select using (bucket_id in ('animal-images','animal-videos','business-assets'));
create policy animal_media_staff_write on storage.objects
  for all using (
    bucket_id in ('animal-images','animal-videos','business-assets')
    and public.is_staff())
  with check (
    bucket_id in ('animal-images','animal-videos','business-assets')
    and public.is_staff());

-- profile-images: public read, users may only write into their own folder
-- (path convention: profile-images/{auth.uid()}/file).
create policy profile_images_read on storage.objects
  for select using (bucket_id = 'profile-images');
create policy profile_images_owner_write on storage.objects
  for all using (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text)
  with check (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text);

-- medical-docs: NO direct public/authenticated reads. Vets & staff may
-- read/write; customers receive short-lived signed URLs issued by the
-- service-role edge function (which bypasses RLS).
create policy medical_docs_staff on storage.objects
  for all using (
    bucket_id = 'medical-docs'
    and public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (
    bucket_id = 'medical-docs'
    and public.has_any_role(array['veterinarian','super_admin','store_manager']));
