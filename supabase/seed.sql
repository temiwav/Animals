-- PawMart development seed — demonstration data only.
-- Run with: supabase db seed  (local/dev only — never against production)
-- All animals use DEMO-* animal codes and is_demo = true.
-- No medical record is marked verified.

insert into animal_categories (slug, name, sort_order, image_url) values
  ('dogs', 'Dogs', 1, '/images/dog-labrador.jpg'),
  ('cats', 'Cats', 2, '/images/cat-maine-coon.jpg')
on conflict (slug) do nothing;

with d as (select id from animal_categories where slug = 'dogs'),
     c as (select id from animal_categories where slug = 'cats')
insert into breeds (category_id, slug, name, origin, size_class, temperament, image_url) values
  ((select id from d), 'golden-retriever', 'Golden Retriever', 'Scotland', 'large', array['Friendly','Intelligent','Devoted'], '/images/dog-retriever-golden.jpg'),
  ((select id from d), 'german-shepherd', 'German Shepherd', 'Germany', 'large', array['Confident','Loyal','Courageous'], '/images/dog-german-shepherd.jpg'),
  ((select id from d), 'french-bulldog', 'French Bulldog', 'France', 'small', array['Playful','Adaptable','Smart'], '/images/dog-bulldog-french.jpg'),
  ((select id from d), 'labrador-retriever', 'Labrador Retriever', 'Canada', 'large', array['Outgoing','Gentle','Agile'], '/images/dog-labrador.jpg'),
  ((select id from d), 'siberian-husky', 'Siberian Husky', 'Siberia', 'large', array['Energetic','Mischievous','Loyal'], '/images/dog-husky.jpg'),
  ((select id from d), 'beagle', 'Beagle', 'England', 'medium', array['Merry','Curious','Friendly'], '/images/dog-beagle.jpg'),
  ((select id from d), 'dachshund', 'Dachshund', 'Germany', 'small', array['Clever','Lively','Devoted'], '/images/dog-dachshund.jpg'),
  ((select id from d), 'poodle', 'Poodle', 'Germany', 'medium', array['Proud','Active','Very smart'], '/images/dog-poodle-standard.jpg'),
  ((select id from d), 'shih-tzu', 'Shih Tzu', 'Tibet', 'small', array['Affectionate','Playful','Outgoing'], '/images/dog-shihtzu.jpg'),
  ((select id from d), 'rottweiler', 'Rottweiler', 'Germany', 'giant', array['Loyal','Confident','Guardian'], '/images/dog-rottweiler.jpg'),
  ((select id from c), 'persian', 'Persian', 'Iran', 'medium', array['Calm','Sweet','Quiet'], '/images/cat-persian.jpg'),
  ((select id from c), 'british-shorthair', 'British Shorthair', 'United Kingdom', 'medium', array['Easygoing','Calm','Loyal'], '/images/cat-british-shorthair.jpg'),
  ((select id from c), 'maine-coon', 'Maine Coon', 'United States', 'large', array['Gentle','Sociable','Playful'], '/images/cat-maine-coon.jpg'),
  ((select id from c), 'siamese', 'Siamese', 'Thailand', 'medium', array['Vocal','Affectionate','Social'], '/images/cat-siamese.jpg'),
  ((select id from c), 'bengal', 'Bengal', 'United States', 'medium', array['Active','Curious','Athletic'], '/images/cat-bengal.jpg'),
  ((select id from c), 'ragdoll', 'Ragdoll', 'United States', 'large', array['Relaxed','Gentle','Devoted'], '/images/cat-ragdoll.jpg'),
  ((select id from c), 'scottish-fold', 'Scottish Fold', 'Scotland', 'small', array['Sweet','Soft-spoken','Adaptable'], '/images/cat-scottish-fold.jpg'),
  ((select id from c), 'sphynx', 'Sphynx', 'Canada', 'medium', array['Energetic','Loving','Curious'], '/images/cat-sphynx.jpg')
on conflict (slug) do nothing;

-- Animals: codes DEMO-D-*/DEMO-C-* mark development data.
with ins as (
  select
    v.animal_code, v.name, v.cat, v.breed, v.dob, v.gender::gender_t, v.weight, v.colour,
    v.size::size_class_t, v.price, v.orig, v.status::animal_status_t,
    v.feat, v.best, v.loc, v.descr, v.img
  from (values
    ('DEMO-D-0001','Bailey','dogs','golden-retriever', date '2026-09-01','male', 7.2,'Golden','large', 1450, 1650,'available', true,  true,  'Manchester, UK','Confident, people-oriented Golden Retriever puppy from health-tested parents.','/images/dog-retriever-golden.jpg'),
    ('DEMO-D-0002','Rex','dogs','german-shepherd',     date '2026-07-15','male', 14.5,'Black & tan','large', 1800, 2100,'available', true,  true,  'Leeds, UK','Alert, confident German Shepherd puppy — parents hip-scored.','/images/dog-german-shepherd.jpg'),
    ('DEMO-D-0003','Coco','dogs','french-bulldog',     date '2026-08-10','female',5.4,'Fawn','small', 2400, null,'available', false, true,  'London, UK','Cheerful French Bulldog puppy, ideal for apartment living.','/images/dog-bulldog-french.jpg'),
    ('DEMO-D-0004','Max','dogs','labrador-retriever',  date '2026-09-10','male', 6.8,'Chocolate','large', 1250, 1400,'available', true,  false, 'Bristol, UK','Bouncy, food-motivated Labrador pup.','/images/dog-labrador.jpg'),
    ('DEMO-D-0005','Nova','dogs','siberian-husky',     date '2026-06-01','female',12.3,'Grey & white','large', 1600, null,'reserved', false, false, 'Glasgow, UK','Striking, energetic Husky — needs an experienced, active home.','/images/dog-husky.jpg'),
    ('DEMO-D-0006','Buddy','dogs','beagle',            date '2026-08-05','male', 5.9,'Tricolour','medium', 950, null,'available', false, false, 'York, UK','Merry, nose-led Beagle puppy.','/images/dog-beagle.jpg'),
    ('DEMO-D-0007','Daisy','dogs','dachshund',         date '2026-07-01','female',4.2,'Red','small', 1100, 1250,'available', false, false, 'Bath, UK','Sweet, lively miniature Dachshund.','/images/dog-dachshund.jpg'),
    ('DEMO-D-0008','Teddy','dogs','poodle',            date '2026-08-20','male', 6.4,'Apricot','medium', 1350, null,'available', false, false, 'Oxford, UK','Bright, hypoallergenic-coat Standard Poodle puppy.','/images/dog-poodle-standard.jpg'),
    ('DEMO-C-0001','Cleo','cats','persian',            date '2026-08-15','female',2.1,'Cream','small', 1200, 1450,'available', true,  true,  'London, UK','Serene, doll-faced Persian kitten with a luxurious coat.','/images/cat-persian.jpg'),
    ('DEMO-C-0002','Oliver','cats','british-shorthair',date '2026-09-05','male', 1.8,'Blue','medium', 1350, null,'available', false, true,  'Kent, UK','Plush-coated British Shorthair kitten — calm and sturdy.','/images/cat-british-shorthair.jpg'),
    ('DEMO-C-0003','Moose','cats','maine-coon',        date '2026-07-20','male', 3.9,'Brown tabby','large', 1500, 1700,'available', true,  false, 'Edinburgh, UK','Sociable Maine Coon kitten showing the breed’s signature size.','/images/cat-maine-coon.jpg'),
    ('DEMO-C-0004','Suki','cats','siamese',            date '2026-08-25','female',1.9,'Seal point','medium', 1100, null,'available', false, false, 'Cambridge, UK','Chatty, people-focused Siamese kitten.','/images/cat-siamese.jpg'),
    ('DEMO-C-0005','Zara','cats','bengal',             date '2026-06-15','female',3.1,'Rosetted','medium', 2100, null,'reserved', false, false, 'London, UK','Glitter-coated Bengal kitten — athletic and clever.','/images/cat-bengal.jpg'),
    ('DEMO-C-0006','Willow','cats','ragdoll',          date '2026-09-08','female',1.6,'Blue bicolour','large', 1400, 1550,'available', false, false, 'Norwich, UK','Floppy, trusting Ragdoll kitten.','/images/cat-ragdoll.jpg')
  ) as v(animal_code, name, cat, breed, dob, gender, weight, colour, size, price, orig, status, feat, best, loc, descr, img)
)
insert into animals (animal_code, name, category_id, breed_id, dob, gender, weight_kg,
  colour, size_class, price, original_price, status, is_published, is_featured,
  is_bestseller, is_demo, location_label, description, health_summary,
  medical_status, microchipped, vaccinated)
select
  ins.animal_code, ins.name, c.id, b.id, ins.dob, ins.gender, ins.weight, ins.colour,
  ins.size, ins.price, ins.orig, ins.status, true, ins.feat, ins.best, true,
  ins.loc, ins.descr, 'First vaccination course complete, microchipped, vet examined.',
  'pending', true, true
from ins
join animal_categories c on c.slug = ins.cat
left join breeds b on b.slug = ins.breed
on conflict (animal_code) do nothing;

-- Primary image row per seeded animal + empty pending medical record.
insert into animal_images (animal_id, url, kind, alt, is_primary)
select a.id, v.img, 'image', a.name, true
from (values
  ('DEMO-D-0001','/images/dog-retriever-golden.jpg'),
  ('DEMO-D-0002','/images/dog-german-shepherd.jpg'),
  ('DEMO-D-0003','/images/dog-bulldog-french.jpg'),
  ('DEMO-D-0004','/images/dog-labrador.jpg'),
  ('DEMO-D-0005','/images/dog-husky.jpg'),
  ('DEMO-D-0006','/images/dog-beagle.jpg'),
  ('DEMO-D-0007','/images/dog-dachshund.jpg'),
  ('DEMO-D-0008','/images/dog-poodle-standard.jpg'),
  ('DEMO-C-0001','/images/cat-persian.jpg'),
  ('DEMO-C-0002','/images/cat-british-shorthair.jpg'),
  ('DEMO-C-0003','/images/cat-maine-coon.jpg'),
  ('DEMO-C-0004','/images/cat-siamese.jpg'),
  ('DEMO-C-0005','/images/cat-bengal.jpg'),
  ('DEMO-C-0006','/images/cat-ragdoll.jpg')
) as v(code, img)
join animals a on a.animal_code = v.code
on conflict do nothing;

insert into medical_records (animal_id, notes, status)
select id, 'Demo record — awaiting veterinary review.', 'pending'
from animals where animal_code like 'DEMO-%'
on conflict (animal_id) do nothing;

insert into destination_compliance (country_code, category_id, delivery_methods, is_enabled)
select ctry, c.id, '{standard,express,pickup}'::delivery_method_t[], true
from (values ('US'),('GB'),('DE'),('FR'),('ES'),('IT'),('NL'),('IE')) as v(ctry)
cross join animal_categories c
on conflict (country_code, category_id) do nothing;
