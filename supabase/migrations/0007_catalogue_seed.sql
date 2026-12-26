-- 0007_catalogue_seed.sql — initial breed catalogue + extended breed data.
-- Idempotent: safe to re-run (upserts on slug/id). No existing rows are deleted.
-- Breed facts sourced from AKC, TICA, CFA, FCI and veterinary literature (see breedData.sources).
-- Health notes describe breed-associated risks, not guarantees about any individual animal.

alter table public.breeds add column if not exists "breedData" jsonb not null default '{}'::jsonb;

insert into public."animalCategories" (id, slug, name, description, "sortOrder") values
  ('cat-dogs', 'dogs', 'Dogs', 'Puppies and dogs from responsible breeders', 1),
  ('cat-cats', 'cats', 'Cats', 'Kittens and cats from responsible breeders', 2)
on conflict (id) do nothing;

create or replace function public._seed_breed(
  p_slug text, p_name text, p_cat text, p_size text, p_origin text,
  p_desc text, p_care text, p_temp text[], p_img text, p_data jsonb
) returns void language sql as $$
  insert into public.breeds (id, slug, name, "categorySlug", "sizeClass", origin, description, care, temperament, "imageUrl", active, "breedData")
  values ('breed-' || p_slug, p_slug, p_name, p_cat, p_size, p_origin, p_desc, p_care, p_temp, p_img, true, p_data)
  on conflict (slug) do update set
    name = excluded.name, "categorySlug" = excluded."categorySlug", "sizeClass" = excluded."sizeClass",
    origin = excluded.origin, description = excluded.description, care = excluded.care,
    temperament = excluded.temperament, "breedData" = excluded."breedData",
    "imageUrl" = coalesce(public.breeds."imageUrl", excluded."imageUrl"),
    "updatedAt" = now();
$$;

-- ------------------------------------------------------------------ CATS
select public._seed_breed('maine-coon','Maine Coon','cats','large','United States',
 'One of the largest domestic cat breeds, developed in the US state of Maine. Distinguished by a long shaggy coat, tufted ears and a bushy tail.',
 'Weekly brushing prevents mats. Highly sociable and typically enjoys interactive play; provide sturdy climbing furniture sized for a large cat.',
 array['Gentle','Sociable','Playful','Intelligent'],'/animals/cats/maine-coon/breed-ref-01.jpg',
 '{"weightKg":[4,9],"heightCm":[25,41],"lifespanYears":[12,15],"coat":"Long, water-resistant","exercise":"Moderate","grooming":"Weekly brushing","healthRisks":["Hypertrophic cardiomyopathy (HCM)","Hip dysplasia","Spinal muscular atrophy"],"sources":["CFA","TICA","AKC"]}'::jsonb);

select public._seed_breed('scottish-fold','Scottish Fold','cats','small','Scotland',
 'Recognised by folded ears caused by a cartilage gene mutation. Sweet-natured and adaptable — but the same gene (TRPV4/osteochondrodysplasia) can cause painful cartilage and joint disease, so ethical breeding and veterinary monitoring are essential.',
 'Gentle ear cleaning only when needed; never manipulate the fold. Monitor gait and tail flexibility — stiffness or reluctance to jump can indicate osteochondrodysplasia and needs a vet.',
 array['Sweet','Soft-spoken','Adaptable','Calm'],'/animals/cats/scottish-fold/breed-ref-01.jpg',
 '{"weightKg":[2.7,6],"heightCm":[20,30],"lifespanYears":[11,15],"coat":"Short or long, dense","exercise":"Low-moderate","grooming":"Weekly","healthRisks":["Osteochondrodysplasia — cartilage/bone disease linked to the fold gene","Arthritis","Kidney disease (PKD in some lines)"],"sources":["CFA","TICA","GCCF (does not register — welfare concerns)"]}'::jsonb);

select public._seed_breed('persian','Persian','cats','medium','Iran',
 'A long-established breed with a long flowing coat and brachycephalic (flat) face. Calm, quiet companion suited to relaxed households.',
 'Daily grooming is required — the long coat mats quickly. Flat-faced Persians may have tear-duct overflow and breathing sensitivity; keep facial folds clean and cool in heat.',
 array['Calm','Sweet','Quiet','Affectionate'],'/animals/cats/persian/breed-ref-01.jpg',
 '{"weightKg":[3,5.5],"heightCm":[20,25],"lifespanYears":[12,17],"coat":"Long, dense undercoat","exercise":"Low","grooming":"Daily","healthRisks":["Brachycephalic airway issues","Polycystic kidney disease (PKD)","Progressive retinal atrophy","Tear-duct overflow"],"sources":["CFA","TICA","FIFe"]}'::jsonb);

select public._seed_breed('british-shorthair','British Shorthair','cats','medium','United Kingdom',
 'A sturdy, easygoing breed with a dense plush "teddy-bear" coat, most famously in blue. Independent but loyal — a calm family companion.',
 'Weekly brushing; more during seasonal shedding. Prone to weight gain — manage portions and encourage play.',
 array['Easygoing','Calm','Loyal','Independent'],'/animals/cats/british-shorthair/breed-ref-01.jpg',
 '{"weightKg":[3.5,8],"heightCm":[30,35],"lifespanYears":[12,17],"coat":"Short, dense plush","exercise":"Low-moderate","grooming":"Weekly","healthRisks":["Hypertrophic cardiomyopathy (HCM)","Obesity","Polycystic kidney disease (in outcrossed lines)"],"sources":["CFA","GCCF","TICA"]}'::jsonb);

select public._seed_breed('ragdoll','Ragdoll','cats','large','United States',
 'Large, blue-eyed, semi-longhaired breed developed in California, famous for going limp when held. Docile and people-oriented.',
 'Twice-weekly brushing; low-matting silky coat. Strictly an indoor breed — trusting nature makes them poor at self-defence outdoors.',
 array['Relaxed','Gentle','Devoted','Docile'],'/animals/cats/ragdoll/breed-ref-01.jpg',
 '{"weightKg":[3.5,9],"heightCm":[23,28],"lifespanYears":[12,17],"coat":"Semi-long, silky","exercise":"Low-moderate","grooming":"Twice weekly","healthRisks":["Hypertrophic cardiomyopathy (HCM — genetic test available)","Bladder stones"],"sources":["CFA","TICA"]}'::jsonb);

-- ------------------------------------------------------------------ DOGS
select public._seed_breed('rottweiler','Rottweiler','dogs','giant','Germany',
 'Powerful working breed descended from Roman drover dogs. Confident, loyal guardian; needs experienced handling and early socialisation.',
 'Daily exercise plus mental work. Short coat — weekly brushing. Not recommended for first-time owners; consistent training from puppyhood is essential.',
 array['Loyal','Confident','Courageous','Calm'],'/animals/dogs/rottweiler/breed-ref-01.jpg',
 '{"weightKg":[36,60],"heightCm":[56,69],"lifespanYears":[8,10],"coat":"Short, dense","exercise":"High","grooming":"Weekly","healthRisks":["Hip and elbow dysplasia","Osteosarcoma","Aortic stenosis","Bloat (GDV)"],"sources":["AKC","FCI","ADRK"]}'::jsonb);

select public._seed_breed('boerboel','Boerboel','dogs','giant','South Africa',
 'South African mastiff-type farm guardian — powerful, territorial and devoted to family. Bred to protect homesteads; a serious guardian breed.',
 'Needs a confident owner, secure fencing, early socialisation and daily exercise. Short coat, minimal grooming.',
 array['Protective','Confident','Devoted','Territorial'],'/animals/dogs/boerboel/breed-ref-01.jpg',
 '{"weightKg":[50,90],"heightCm":[55,70],"lifespanYears":[9,11],"coat":"Short, smooth","exercise":"Moderate-high","grooming":"Weekly","healthRisks":["Hip and elbow dysplasia","Entropion/ectropion","Bloat (GDV)","Vaginal hyperplasia"],"sources":["AKC","SABBS","KUSA"]}'::jsonb);

select public._seed_breed('toy-poodle','Toy Poodle','dogs','toy','Germany/France',
 'Smallest poodle variety (under 28 cm). Exceptionally intelligent and trainable, low-shedding curly coat.',
 'Daily mental stimulation is as important as exercise. Professional grooming every 4–6 weeks.',
 array['Very smart','Active','Alert','Affectionate'],'/animals/dogs/toy-poodle/breed-ref-01.jpg',
 '{"weightKg":[2,4.5],"heightCm":[24,28],"lifespanYears":[14,18],"coat":"Curly, low-shedding","exercise":"Moderate","grooming":"Professional 4–6 weekly","healthRisks":["Patellar luxation","Legg-Calve-Perthes","Progressive retinal atrophy","Dental disease"],"sources":["AKC","FCI"]}'::jsonb);

select public._seed_breed('miniature-poodle','Miniature Poodle','dogs','small','Germany/France',
 'Mid-size poodle variety (28–35 cm). Combines the toy''s intelligence with a sturdier frame; excels in obedience and agility.',
 'Daily exercise and training games. Professional grooming every 4–6 weeks; check ears weekly.',
 array['Very smart','Active','Proud','Trainable'],'/animals/dogs/miniature-poodle/breed-ref-01.jpg',
 '{"weightKg":[5,9],"heightCm":[28,35],"lifespanYears":[13,15],"coat":"Curly, low-shedding","exercise":"Moderate-high","grooming":"Professional 4–6 weekly","healthRisks":["Patellar luxation","Progressive retinal atrophy","Addison''s disease","Epilepsy"],"sources":["AKC","FCI"]}'::jsonb);

select public._seed_breed('cavapoo','Cavapoo','dogs','small','Australia/United States',
 'Cavalier King Charles Spaniel × Poodle crossbreed. Affectionate, low-shedding companion popular with families and first-time owners.',
 'Regular brushing and professional grooming every 6–8 weeks. Moderate daily exercise; thrives on company and dislikes long isolation.',
 array['Affectionate','Gentle','Sociable','Playful'],'/animals/dogs/cavapoo/breed-ref-01.jpg',
 '{"weightKg":[5,10],"heightCm":[28,35],"lifespanYears":[12,15],"coat":"Wavy/curly, low-shedding","exercise":"Moderate","grooming":"Regular brushing + professional","healthRisks":["Mitral valve disease (from Cavalier lines)","Syringomyelia (from Cavalier lines)","Patellar luxation","Hip dysplasia"],"note":"Crossbreed — individual traits vary; ask for both parents'' health tests.","sources":["AKC (parent breeds)","DACH Trust"]}'::jsonb);

select public._seed_breed('goldendoodle','Goldendoodle','dogs','large','United States/Australia',
 'Golden Retriever × Poodle crossbreed. Friendly, energetic, often low-shedding — one of the most popular family crossbreeds.',
 'Needs daily exercise and grooming every 6–8 weeks; coat type varies per litter. Early socialisation recommended.',
 array['Friendly','Energetic','Intelligent','Sociable'],'/animals/dogs/goldendoodle/breed-ref-01.jpg',
 '{"weightKg":[15,35],"heightCm":[45,61],"lifespanYears":[10,15],"coat":"Wavy/curly, varies","exercise":"High","grooming":"Regular + professional","healthRisks":["Hip dysplasia","Progressive retinal atrophy","Allergies","Subvalvular aortic stenosis"],"note":"Crossbreed — coat and size vary; verify parent health clearances.","sources":["AKC (parent breeds)","GANA"]}'::jsonb);

select public._seed_breed('german-shepherd','German Shepherd','dogs','large','Germany',
 'Versatile working breed — herding, police, service and family guardian. Highly trainable, confident and loyal.',
 'High exercise and mental-work needs; sheds heavily year-round (weekly+ brushing). Requires committed training.',
 array['Confident','Loyal','Courageous','Intelligent'],'/animals/dogs/german-shepherd/breed-ref-01.jpg',
 '{"weightKg":[22,40],"heightCm":[55,65],"lifespanYears":[9,13],"coat":"Medium double coat","exercise":"High","grooming":"Weekly+","healthRisks":["Hip and elbow dysplasia","Degenerative myelopathy","Bloat (GDV)","Exocrine pancreatic insufficiency"],"sources":["AKC","FCI","SV"]}'::jsonb);

select public._seed_breed('french-bulldog','French Bulldog','dogs','small','France/England',
 'Compact companion breed with bat ears and a brachycephalic (flat) face. Playful and adaptable to city life — but the flat face brings real respiratory risk.',
 'Strictly limited exercise in heat/humidity — overheats quickly. Never leave near water unsupervised (poor swimmers). Clean skin folds weekly.',
 array['Playful','Adaptable','Smart','Affectionate'],'/animals/dogs/french-bulldog/breed-ref-01.jpg',
 '{"weightKg":[8,14],"heightCm":[28,33],"lifespanYears":[10,12],"coat":"Short, smooth","exercise":"Low","grooming":"Weekly + fold care","healthRisks":["Brachycephalic obstructive airway syndrome (BOAS)","Spinal disorders (hemivertebrae, IVDD)","Skin-fold dermatitis","Heatstroke sensitivity","Caesarean births common"],"sources":["AKC","The Kennel Club","FCI"]}'::jsonb);

select public._seed_breed('golden-retriever','Golden Retriever','dogs','large','Scotland',
 'Friendly, intelligent gundog — among the most popular family breeds worldwide. Eager to please and highly trainable.',
 'At least an hour of daily exercise; loves retrieving and swimming. Weekly brushing, more in shedding season.',
 array['Friendly','Intelligent','Devoted','Trusting'],'/animals/dogs/golden-retriever/breed-ref-01.jpg',
 '{"weightKg":[25,34],"heightCm":[51,61],"lifespanYears":[10,12],"coat":"Medium double, water-repellent","exercise":"High","grooming":"Weekly+","healthRisks":["Hip and elbow dysplasia","Cancer predisposition (haemangiosarcoma, lymphoma)","Hypothyroidism","Atopy/skin allergies"],"sources":["AKC","The Kennel Club","GRCA"]}'::jsonb);

drop function public._seed_breed(text,text,text,text,text,text,text,text[],text,jsonb);
