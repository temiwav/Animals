-- 0009_admin_columns_owner_drafts.sql
-- (a) columns the admin form expects that the original schema lacked;
-- (b) the owner's two cats from animals.zip — inserted as UNPUBLISHED DRAFTS.
--     No name/sex/age/price is invented; every pending field is explicit.

alter table public.animals add column if not exists "ageMonths" int;
alter table public.animals add column if not exists "healthExamined" boolean not null default false;
alter table public.animals add column if not exists "source" text;
alter table public."animalCategories" add column if not exists active boolean not null default true;

-- Owner cats (photos already in repo under public/animals/). Draft + unpublished
-- → invisible to customers until the owner fills real details and publishes.
insert into public.animals
  (id, "animalCode", name, "categorySlug", "breedId", "breedSlug", "breedName",
   "priceCents", currency, status, published, "medicalVerificationStatus",
   "internalNotes", source, "isDemo")
values
  ('owner-cat-ragdoll-01', 'PM-C-PEND01', '(pending name)', 'cats', 'breed-ragdoll',
   'ragdoll', 'Ragdoll', 0, 'USD', 'draft', false, 'pending',
   'Blue Bicolor Ragdoll from owner archive. Needs: name, sex, DOB/age, price.',
   'owner-archive', false),
  ('owner-cat-white-01', 'PM-C-PEND02', '(pending name)', 'cats', null,
   null, null, 0, 'USD', 'draft', false, 'pending',
   'White longhaired cat from owner archive. Breed unconfirmed — assign breed in admin. Needs: breed, name, sex, DOB/age, price.',
   'owner-archive', false)
on conflict (id) do nothing;

insert into public.animal_images (id, "animalId", url, alt, "sortOrder", "primary", source)
values
  ('img-oc-ragdoll-1', 'owner-cat-ragdoll-01', '/animals/cats/ragdoll/blue-bicolor-ragdoll/photo-01.jpg', 'Blue Bicolor Ragdoll photo 1', 0, true,  'owner-archive'),
  ('img-oc-ragdoll-2', 'owner-cat-ragdoll-01', '/animals/cats/ragdoll/blue-bicolor-ragdoll/photo-02.jpg', 'Blue Bicolor Ragdoll photo 2', 1, false, 'owner-archive'),
  ('img-oc-ragdoll-3', 'owner-cat-ragdoll-01', '/animals/cats/ragdoll/blue-bicolor-ragdoll/photo-03.jpg', 'Blue Bicolor Ragdoll photo 3', 2, false, 'owner-archive'),
  ('img-oc-white-1',   'owner-cat-white-01',   '/animals/cats/unclassified/pure-white-longhaired/photo-01.jpg', 'White longhaired cat photo 1', 0, true,  'owner-archive'),
  ('img-oc-white-2',   'owner-cat-white-01',   '/animals/cats/unclassified/pure-white-longhaired/photo-02.jpg', 'White longhaired cat photo 2', 1, false, 'owner-archive')
on conflict (id) do nothing;

update public.animals set "primaryImage" = '/animals/cats/ragdoll/blue-bicolor-ragdoll/photo-01.jpg'
  where id = 'owner-cat-ragdoll-01';
update public.animals set "primaryImage" = '/animals/cats/unclassified/pure-white-longhaired/photo-01.jpg'
  where id = 'owner-cat-white-01';
