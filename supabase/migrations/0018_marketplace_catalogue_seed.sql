-- 0018_marketplace_catalogue_seed.sql
-- Marketplace catalogue seed: 20 dogs + 20 cats as UNPUBLISHED DRAFTS, plus the
-- breed rows they reference and organised pending-verification medical records.
--
-- SAFETY
--   * Every INSERT uses ON CONFLICT DO NOTHING — safe to re-run; never
--     overwrites, deletes or renames existing rows (Zara/Rio untouched).
--   * Codes PET-DOG-1xxx / PET-CAT-2xxx are reserved for this seed only.
--   * All animals: status='draft', published=false → invisible on the
--     storefront until an admin reviews and publishes.
--   * No images are assigned — owner uploads photos via Admin → Animals/Media.
--   * Prices are INDICATIVE Nigerian-market estimates in NGN (kobo), flagged
--     as estimates in internalNotes — not verified breeder quotes.
--   * Medical rows are recordType-scaffolded placeholders with status
--     'not_submitted'. No vaccination dates, vet names, exam results,
--     microchip numbers or certificates are invented.
--
-- VERIFY AFTER RUNNING:
--   select count(*) from animals where "animalCode" ~ '^PET-(DOG|CAT)-';
--   select "animalCode", name, "breedSlug", status, published from animals
--     where "animalCode" ~ '^PET-' order by "animalCode";
--   select "recordType", count(*) from medical_records
--     where id like 'med-pet-%' group by 1;

-- ================================================================ breeds
-- Only breeds missing from the catalogue are inserted; existing breed rows
-- are never touched.

insert into public.breeds (id, slug, name, "categorySlug", "sizeClass", origin, description, temperament, active)
values
  ('breed-labrador-retriever','labrador-retriever','Labrador Retriever','dogs','large','United Kingdom / Canada','Outgoing, even-tempered retriever; one of the world''s most popular family and working dogs.',array['Friendly','Outgoing','Gentle','Trainable'],true),
  ('breed-siberian-husky','siberian-husky','Siberian Husky','dogs','medium','Siberia','Endurance sled dog with a thick double coat; energetic, independent and famously talkative.',array['Energetic','Independent','Friendly','Mischievous'],true),
  ('breed-pomeranian','pomeranian','Pomeranian','dogs','small','Germany / Poland','Tiny spitz-type companion with a profuse coat and a bold, lively personality.',array['Lively','Bold','Alert','Affectionate'],true),
  ('breed-shih-tzu','shih-tzu','Shih Tzu','dogs','small','China / Tibet','Affectionate lap companion bred for Chinese royalty; charming and adaptable to apartment life.',array['Affectionate','Playful','Gentle','Adaptable'],true),
  ('breed-beagle','beagle','Beagle','dogs','small','United Kingdom','Merry scent hound; curious, food-motivated and excellent with children.',array['Curious','Merry','Friendly','Determined'],true),
  ('breed-doberman-pinscher','doberman-pinscher','Doberman Pinscher','dogs','large','Germany','Alert, loyal guardian; athletic and highly trainable with clear, consistent leadership.',array['Loyal','Alert','Fearless','Obedient'],true),
  ('breed-cane-corso','cane-corso','Cane Corso','dogs','giant','Italy','Italian mastiff; powerful, protective and devoted — needs experienced, confident handling.',array['Protective','Confident','Loyal','Reserved'],true),
  ('breed-chow-chow','chow-chow','Chow Chow','dogs','medium','China','Ancient spitz breed with lion-like mane and blue-black tongue; dignified and aloof with strangers.',array['Dignified','Aloof','Loyal','Independent'],true),
  ('breed-dachshund','dachshund','Dachshund','dogs','small','Germany','Long-bodied scent hound; brave, clever and comical, originally bred to hunt badgers.',array['Brave','Clever','Playful','Stubborn'],true),
  ('breed-maltese','maltese','Maltese','dogs','small','Malta','Gentle toy companion with a silky white coat; affectionate and surprisingly playful.',array['Gentle','Playful','Affectionate','Lively'],true),
  ('breed-yorkshire-terrier','yorkshire-terrier','Yorkshire Terrier','dogs','small','England','Feisty toy terrier with a long silky coat; bold and devoted despite its tiny size.',array['Bold','Devoted','Sprightly','Confident'],true),
  ('breed-belgian-malinois','belgian-malinois','Belgian Malinois','dogs','large','Belgium','Elite working shepherd; intense, driven and athletic — thrives with experienced, active owners.',array['Intelligent','Driven','Alert','Hard-working'],true),
  ('breed-border-collie','border-collie','Border Collie','dogs','medium','United Kingdom','Widely considered the most intelligent dog breed; tireless herder needing a job to do.',array['Brilliant','Energetic','Focused','Responsive'],true),
  ('breed-american-bully','american-bully','American Bully','dogs','medium','United States','Compact, muscular companion breed developed for a gentle, stable family temperament.',array['Gentle','Confident','Friendly','Loyal'],true),
  ('breed-boxer','boxer','Boxer','dogs','large','Germany','Playful, exuberant working dog; patient with children and loyal to its family.',array['Playful','Loyal','Energetic','Brave'],true),
  ('breed-bengal','bengal','Bengal','cats','medium','United States','Athletic hybrid-derived breed with a striking rosetted coat; active and highly interactive.',array['Active','Curious','Confident','Playful'],true),
  ('breed-siamese','siamese','Siamese','cats','medium','Thailand','Sleek, vocal and intensely social; one of the oldest and most recognisable breeds.',array['Vocal','Social','Affectionate','Clever'],true),
  ('breed-sphynx','sphynx','Sphynx','cats','medium','Canada','Hairless breed needing skin care and warmth; extroverted and people-focused.',array['Extroverted','Affectionate','Energetic','Curious'],true),
  ('breed-russian-blue','russian-blue','Russian Blue','cats','medium','Russia','Elegant short plush blue coat; gentle, quiet and reserved with strangers.',array['Gentle','Quiet','Reserved','Loyal'],true),
  ('breed-american-shorthair','american-shorthair','American Shorthair','cats','medium','United States','Easy-going working cat descended from ship cats; healthy, adaptable and low-maintenance.',array['Easy-going','Adaptable','Gentle','Independent'],true),
  ('breed-abyssinian','abyssinian','Abyssinian','cats','medium','Ethiopia / UK','Slender, ticked-coat athlete; busy, playful and constantly in motion.',array['Active','Playful','Curious','Intelligent'],true),
  ('breed-birman','birman','Birman','cats','medium','Myanmar / France','Blue-eyed colourpoint with silky coat and white gloves; sweet, patient and people-oriented.',array['Sweet','Patient','Gentle','Sociable'],true),
  ('breed-norwegian-forest-cat','norwegian-forest-cat','Norwegian Forest Cat','cats','large','Norway','Large, weatherproof forest cat; calm, hardy and fond of climbing.',array['Calm','Hardy','Independent','Friendly'],true),
  ('breed-turkish-angora','turkish-angora','Turkish Angora','cats','small','Turkey','Fine-boned, silky natural breed; graceful, playful and often fond of water.',array['Graceful','Playful','Affectionate','Intelligent'],true),
  ('breed-exotic-shorthair','exotic-shorthair','Exotic Shorthair','cats','medium','United States','Shorthaired Persian-type; calm, sweet and lower-maintenance than the Persian coat.',array['Calm','Sweet','Quiet','Affectionate'],true),
  ('breed-burmese','burmese','Burmese','cats','small','Myanmar / United States','Compact, people-loving cat with a satin coat; playful well into adulthood.',array['People-loving','Playful','Trusting','Vocal'],true),
  ('breed-devon-rex','devon-rex','Devon Rex','cats','small','England','Wavy-coated pixie cat; mischievous, active and devoted to its humans.',array['Mischievous','Active','Devoted','Playful'],true),
  ('breed-oriental-shorthair','oriental-shorthair','Oriental Shorthair','cats','medium','United Kingdom','Sleek Siamese-type in many colours; talkative, athletic and attention-seeking.',array['Talkative','Athletic','Affectionate','Curious'],true),
  ('breed-himalayan','himalayan','Himalayan','cats','medium','United States','Persian-type with Siamese colourpoints; placid, gentle and suited to calm homes.',array['Placid','Gentle','Quiet','Affectionate'],true),
  ('breed-domestic-shorthair','domestic-shorthair','Domestic Shorthair','cats','medium','Mixed ancestry','The classic companion cat — mixed ancestry, robust health and endless variety.',array['Adaptable','Independent','Playful','Hardy'],true)
on conflict (id) do nothing;

-- ================================================================ animals
-- dateOfBirth is an ESTIMATE derived from stated age — flagged in internalNotes.
-- status='draft' + published=false: hidden from the storefront until reviewed.

insert into public.animals
  (id, "animalCode", name, "categorySlug", "categoryId", "breedId", "breedSlug", "breedName",
   "dateOfBirth", "ageMonths", gender, "weightKg", colour, size, characteristics,
   description, temperament, "careRequirements", "specialNeeds",
   "priceCents", "originalPriceCents", currency, status, published, featured, bestseller,
   "isDemo", "healthSummary", "medicalVerificationStatus",
   microchipped, vaccinated, dewormed, "healthExamined", source, "internalNotes")
values
-- ------------------------------------------------------------- dogs 1-10
  ('pet-dog-1001','PET-DOG-1001','Rex','dogs','dogs','breed-golden-retriever','golden-retriever','Golden Retriever',
   current_date - interval '8 months', 8,'male',14.5,'Golden','large','Feathered golden coat; white chest blaze',
   'Rex is a young Golden Retriever with the breed''s trademark sunny disposition — eager to greet everyone, soft-mouthed and quick to learn. Already responding well to basic cues, he''ll slot comfortably into a family that can give him daily exercise and company.',
   'Friendly, eager to please, confident','Daily walks (45–60 min) and play; weekly brushing, more in shedding season; positive-reinforcement training continues to pay off at this age.','Adolescent energy — needs consistent daily exercise and chew outlets.',
   85000000,NULL,'NGN','draft',false,true,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate, not a verified quote. Review price, upload photos, complete medical records, then publish. DOB estimated from stated age.'),

  ('pet-dog-1002','PET-DOG-1002','Cooper','dogs','dogs','breed-labrador-retriever','labrador-retriever','Labrador Retriever',
   current_date - interval '10 months', 10,'male',19.0,'Black','large','Athletic black coat; otter tail',
   'Cooper is a food-motivated, good-humoured young Labrador — the classic all-round family dog. He travels well, settles indoors and retrieves anything thrown for him.',
   'Outgoing, gentle, food-driven','45–60 min daily exercise; watch weight carefully — Labradors gain easily; weekly brushing.','Prone to weight gain — measured feeding recommended.',
   60000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate, not a verified quote. Review before publishing. DOB estimated.'),

  ('pet-dog-1003','PET-DOG-1003','Bruno','dogs','dogs','breed-german-shepherd','german-shepherd','German Shepherd',
   current_date - interval '12 months', 12,'male',26.0,'Black & tan','large','Classic saddle markings; erect ears',
   'Bruno is a one-year-old German Shepherd — intelligent, loyal and already showing the focus the breed is known for. Best suited to an owner who enjoys training and can give him structure and purpose.',
   'Loyal, focused, protective','90+ min daily exercise plus mental work; firm, consistent training; heavy seasonal shedding — brush several times a week.','Working breed — under-stimulation leads to problem behaviours.',
   55000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Experienced-owner breed. DOB estimated.'),

  ('pet-dog-1004','PET-DOG-1004','Teddy','dogs','dogs','breed-french-bulldog','french-bulldog','French Bulldog',
   current_date - interval '9 months', 9,'male',10.5,'Fawn','small','Bat ears; compact muscular frame',
   'Teddy is a compact, comical French Bulldog — happy with short walks and long naps, and deeply attached to his people. Ideal for apartment living with moderate activity.',
   'Affectionate, playful, easy-going','Short daily walks; keep cool — brachycephalic breeds overheat easily; clean facial folds weekly; minimal grooming.','Brachycephalic — heat-sensitive; avoid strenuous exercise in hot weather.',
   220000000,260000000,'NGN','draft',false,true,true,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate; premium-breed pricing needs market check before publishing. DOB estimated.'),

  ('pet-dog-1005','PET-DOG-1005','Milo','dogs','dogs','breed-miniature-poodle','miniature-poodle','Miniature Poodle',
   current_date - interval '7 months', 7,'male',6.0,'Apricot','small','Dense curly apricot coat',
   'Milo is a bright, sprightly Miniature Poodle — hypoallergenic-coated and sharp enough to learn new tricks in a few sessions. A great fit for owners who want a clever, low-shedding companion.',
   'Bright, playful, alert','Professional grooming every 6–8 weeks; 30–45 min daily exercise plus puzzle play; brush coat between grooms.','Coat mats without routine grooming.',
   70000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1006','PET-DOG-1006','Rocky','dogs','dogs','breed-rottweiler','rottweiler','Rottweiler',
   current_date - interval '14 months', 14,'male',38.0,'Black & tan','giant','Powerful build; defined rust markings',
   'Rocky is a confident young Rottweiler — steady, loyal and naturally protective. He needs an experienced owner committed to ongoing socialisation and clear boundaries.',
   'Confident, steady, devoted','60+ min daily exercise; ongoing socialisation essential; firm, reward-based training; light grooming.','Guardian breed — requires experienced handling and continued socialisation.',
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Experienced-owner breed. DOB estimated.'),

  ('pet-dog-1007','PET-DOG-1007','Leo','dogs','dogs','breed-siberian-husky','siberian-husky','Siberian Husky',
   current_date - interval '11 months', 11,'male',21.0,'Grey & white','medium','Blue eyes; thick double coat',
   'Leo is a striking blue-eyed Husky — friendly, dramatic and bursting with energy. Huskies are runners and escape artists, so a secure compound and an active household are essential.',
   'Energetic, independent, sociable','90+ min daily exercise; never off-lead in unsecured areas; heavy double coat — brush often, especially during seasonal blows.','High escape drive — secure fencing mandatory; struggles in sustained heat.',
   75000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Note heat-management needs in Nigerian climate. DOB estimated.'),

  ('pet-dog-1008','PET-DOG-1008','Archie','dogs','dogs','breed-pomeranian','pomeranian','Pomeranian',
   current_date - interval '6 months', 6,'male',2.8,'Orange sable','small','Profuse fox-like coat; plumed tail',
   'Archie is a bold little Pomeranian — a big personality in a tiny, fluffy package. Alert and vocal, he makes an excellent compact companion for city living.',
   'Lively, bold, affectionate','Short daily walks plus indoor play; brush the dense double coat 3–4 times weekly; dental care important in toy breeds.','Toy breed — fragile; supervise around children and larger dogs.',
   90000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1009','PET-DOG-1009','Toby','dogs','dogs','breed-shih-tzu','shih-tzu','Shih Tzu',
   current_date - interval '8 months', 8,'male',5.5,'White & gold','small','Flowing coat; short muzzle',
   'Toby is a sweet-natured Shih Tzu bred purely for companionship — cheerful, adaptable and content in smaller homes. His coat can be kept long or clipped short for easy care.',
   'Affectionate, gentle, adaptable','Daily short walks; daily brushing if kept in full coat, or regular clipping; clean face folds and eyes daily.','Brachycephalic — moderate heat sensitivity.',
   35000000,42000000,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1010','PET-DOG-1010','Max','dogs','dogs','breed-beagle','beagle','Beagle',
   current_date - interval '9 months', 9,'male',10.0,'Tricolour','small','Classic tricolour markings; long ears',
   'Max is a merry, nose-first Beagle — endlessly curious and brilliant with children. His nose rules his world, so secure walks and recall training matter.',
   'Merry, curious, determined','45–60 min daily exercise with sniffing time; keep on lead in open areas; weekly ear checks — long ears trap moisture.','Scent-driven — unreliable off-lead recall; watch weight.',
   60000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

-- ------------------------------------------------------------ dogs 11-20
  ('pet-dog-1011','PET-DOG-1011','Diesel','dogs','dogs','breed-doberman-pinscher','doberman-pinscher','Doberman Pinscher',
   current_date - interval '13 months', 13,'male',34.0,'Black & rust','large','Sleek coat; cropped-ear silhouette (natural ears)',
   'Diesel is an athletic young Doberman — loyal, watchful and exceptionally trainable. He bonds hard to his handler and needs a confident owner and a job to do.',
   'Alert, loyal, obedient','60–90 min daily exercise plus training; minimal grooming; ongoing socialisation for a balanced guardian temperament.','Working guardian — needs experienced handling and structured training.',
   65000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Experienced-owner breed. DOB estimated.'),

  ('pet-dog-1012','PET-DOG-1012','Titan','dogs','dogs','breed-cane-corso','cane-corso','Cane Corso',
   current_date - interval '16 months', 16,'male',44.0,'Grey brindle','giant','Massive frame; brindle coat',
   'Titan is a powerful teenage Cane Corso — calm and deeply loyal with his family, reserved with strangers. A serious guardian breed for experienced owners only.',
   'Protective, calm, confident','60+ min daily exercise; firm consistent training from day one; early and continuing socialisation; light grooming.','Giant guardian breed — experienced owners only; verify local ownership rules.',
   120000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Experienced-owner breed. DOB estimated.'),

  ('pet-dog-1013','PET-DOG-1013','Bear','dogs','dogs','breed-chow-chow','chow-chow','Chow Chow',
   current_date - interval '12 months', 12,'male',25.0,'Red','medium','Dense lion-mane ruff; blue-black tongue',
   'Bear is a dignified, cat-like Chow Chow — loyal to his own people, reserved with strangers and happiest with calm, respectful handling.',
   'Dignified, loyal, independent','Moderate daily exercise; very dense coat — thorough brushing 2–3 times weekly; keep cool in hot weather.','Heat-sensitive heavy coat; aloof — suit experienced, patient owners.',
   95000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1014','PET-DOG-1014','Oscar','dogs','dogs','breed-dachshund','dachshund','Dachshund',
   current_date - interval '10 months', 10,'male',7.5,'Chocolate & tan','small','Long body, short legs; smooth coat',
   'Oscar is a brave, comical Dachshund — a big character in a small body who adores burrowing under blankets. Best in homes that respect his long spine: no stairs marathons or sofa launches.',
   'Brave, clever, stubborn','Two short daily walks; protect his back — use ramps, avoid jumping off furniture; weekly brushing.','IVDD-prone back — handle carefully; discourage jumping and stairs.',
   55000000,65000000,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1015','PET-DOG-1015','Casper','dogs','dogs','breed-maltese','maltese','Maltese',
   current_date - interval '7 months', 7,'male',3.4,'White','small','Silky white floor-length coat',
   'Casper is a gentle, sprightly Maltese — a true lap companion that travels beautifully and thrives on closeness with his people.',
   'Gentle, playful, affectionate','Short daily walks; daily gentle brushing or keep clipped; tear-stain care; regular dental attention.','Toy breed — delicate frame; prone to tear staining.',
   70000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1016','PET-DOG-1016','Ollie','dogs','dogs','breed-yorkshire-terrier','yorkshire-terrier','Yorkshire Terrier',
   current_date - interval '8 months', 8,'male',2.6,'Blue & tan','small','Fine silky steel-blue coat',
   'Ollie is a feisty little Yorkshire Terrier — devoted, watchful and full of terrier spirit despite his handbag size.',
   'Bold, devoted, sprightly','Short daily walks plus play; daily brushing in full coat or regular trims; dental care routine essential for toys.','Toy breed — fragile; low tolerance for rough handling.',
   65000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1017','PET-DOG-1017','Ace','dogs','dogs','breed-belgian-malinois','belgian-malinois','Belgian Malinois',
   current_date - interval '15 months', 15,'male',28.0,'Fawn & black','large','Lean athletic build; black mask',
   'Ace is a high-drive young Malinois — exceptionally intelligent and bred to work. He is NOT a casual pet: he needs an experienced, very active owner and daily structured work or sport.',
   'Driven, intense, brilliant','2+ hrs daily exercise and training; thrives on obedience, agility or detection work; minimal grooming.','Very high drive — experienced working-dog homes only.',
   80000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Working breed — screen buyers carefully. DOB estimated.'),

  ('pet-dog-1018','PET-DOG-1018','Scout','dogs','dogs','breed-border-collie','border-collie','Border Collie',
   current_date - interval '11 months', 11,'male',18.5,'Black & white','medium','Classic collie markings; intense gaze',
   'Scout is a whip-smart young Border Collie — the athlete-scholar of the dog world. He needs a home that will give his brain a daily workout, not just his legs.',
   'Brilliant, energetic, responsive','90+ min daily exercise plus training/games; weekly brushing; without mental work he will invent his own (unwanted) jobs.','Under-stimulated collies develop compulsive behaviours — needs work.',
   60000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1019','PET-DOG-1019','Duke','dogs','dogs','breed-american-bully','american-bully','American Bully',
   current_date - interval '12 months', 12,'male',30.0,'Blue','large','Compact muscular build; broad head',
   'Duke is a people-soft American Bully — bred for a stable, gentle family temperament behind the muscular looks. Sociable, steady and devoted.',
   'Gentle, confident, loyal','45–60 min daily exercise; positive training; minimal grooming; keep lean — the breed gains easily.','Muscular breed — maintain healthy weight; verify local breed rules.',
   100000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-dog-1020','PET-DOG-1020','Zeus','dogs','dogs','breed-boxer','boxer','Boxer',
   current_date - interval '10 months', 10,'male',26.0,'Fawn & white','large','Flashy fawn coat; white markings',
   'Zeus is a bouncy young Boxer — exuberant, patient with children and famously clownish. Boxers stay puppyish for years, which is half their charm.',
   'Playful, loyal, exuberant','60+ min daily play/exercise; short easy-care coat; channel jumping-up with early training.','Slow-maturing — adolescent energy continues to ~2 years.',
   55000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

-- ------------------------------------------------------------- cats 1-10
  ('pet-cat-2001','PET-CAT-2001','Oliver','cats','cats','breed-maine-coon','maine-coon','Maine Coon',
   current_date - interval '9 months', 9,'male',4.8,'Brown tabby','large','Tufted ears; bushy tail; shaggy coat',
   'Oliver is a young Maine Coon — a gentle giant in the making, sociable and dog-like in the way he follows people around. Expect a large, laid-back adult.',
   'Gentle, sociable, playful','Weekly brushing to prevent mats; sturdy climbing furniture; still growing — Maine Coons mature slowly to 3–5 years.',NULL,
   80000000,NULL,'NGN','draft',false,true,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2002','PET-CAT-2002','Luna','cats','cats','breed-ragdoll','ragdoll','Ragdoll',
   current_date - interval '8 months', 8,'female',3.9,'Blue point','medium','Blue eyes; silky colourpoint coat',
   'Luna is a classic Ragdoll — soft, floppy and endlessly gentle. She goes limp in your arms and greets her people at the door.',
   'Gentle, docile, affectionate','Weekly combing; strictly indoor lifestyle recommended — Ragdolls are too trusting for outdoors.',NULL,
   70000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2003','PET-CAT-2003','Nala','cats','cats','breed-british-shorthair','british-shorthair','British Shorthair',
   current_date - interval '10 months', 10,'female',4.2,'Blue','medium','Dense plush blue coat; round copper eyes',
   'Nala is a calm, plush British Shorthair — independent but loyal, happy to share your sofa without demanding constant attention.',
   'Calm, independent, loyal','Weekly brushing; moderate play; watch weight — the breed is prone to becoming round as well as plush.',NULL,
   60000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2004','PET-CAT-2004','Coco','cats','cats','breed-bengal','bengal','Bengal',
   current_date - interval '9 months', 9,'female',4.0,'Brown rosetted','medium','Glittered rosetted coat; athletic build',
   'Coco is a high-energy Bengal with stunning rosettes — athletic, clever and interactive. She needs play, climbing space and engagement, not just a windowsill.',
   'Active, confident, interactive','Daily interactive play (wand toys, fetch); tall cat tree and climbing routes; short easy-care coat.',NULL,
   100000000,NULL,'NGN','draft',false,true,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate; premium breed — verify market. DOB estimated.'),

  ('pet-cat-2005','PET-CAT-2005','Felix','cats','cats','breed-scottish-fold','scottish-fold','Scottish Fold',
   current_date - interval '11 months', 11,'male',4.3,'Grey','small','Folded ears; round expressive face',
   'Felix is a sweet, soft-spoken Scottish Fold. His folded ears come from a cartilage gene that needs monitoring — his home should commit to regular vet checks and gentle handling.',
   'Sweet, calm, adaptable','Weekly grooming; monitor joints/gait — fold gene can cause cartilage disease; keep lean to protect joints.','Fold-gene cartilage risk — needs ongoing joint monitoring.',
   70000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Disclose fold-gene health monitoring to buyer. DOB estimated.'),

  ('pet-cat-2006','PET-CAT-2006','Cleo','cats','cats','breed-persian','persian','Persian',
   current_date - interval '12 months', 12,'female',3.8,'White','medium','Long flowing coat; flat face',
   'Cleo is a serene, glamorous Persian — quiet, gentle and happy in calm homes. Her coat is a daily commitment, and her flat face needs routine eye care.',
   'Serene, gentle, quiet','Daily combing to prevent mats; daily eye cleaning (flat-faced breed); indoor lifestyle.','Brachycephalic + long coat — daily grooming and eye care required.',
   30000000,36000000,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2007','PET-CAT-2007','Shadow','cats','cats','breed-siamese','siamese','Siamese',
   current_date - interval '8 months', 8,'male',3.6,'Seal point','medium','Dark points; vivid blue eyes',
   'Shadow is a vocal, devoted Siamese — he will tell you about his day in detail and wants to be wherever you are. Best for owners who enjoy a chatty, involved cat.',
   'Vocal, social, clever','Interactive daily play; minimal grooming; dislikes being left alone long — consider a companion pet.',NULL,
   35000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2008','PET-CAT-2008','Willow','cats','cats','breed-sphynx','sphynx','Sphynx',
   current_date - interval '10 months', 10,'female',3.2,'Pink-grey','medium','Hairless; warm suede skin; large ears',
   'Willow is an extroverted Sphynx — a warm, people-obsessed cat who needs skin care, warmth and company in exchange for nonstop affection.',
   'Extroverted, affectionate, energetic','Weekly bathing (skin oils build up without fur); keep warm — sweaters/heated beds in cold rooms; strictly indoor.','Hairless — needs regular bathing, warmth and sun protection.',
   120000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. Educate buyer on skin-care routine. DOB estimated.'),

  ('pet-cat-2009','PET-CAT-2009','Mochi','cats','cats','breed-russian-blue','russian-blue','Russian Blue',
   current_date - interval '9 months', 9,'male',4.0,'Blue-grey','medium','Short plush double coat; green eyes',
   'Mochi is an elegant Russian Blue — quiet, gentle and devoted to his chosen people while politely reserved with strangers.',
   'Gentle, quiet, loyal','Low-maintenance coat — weekly brush; routine-loving; appreciates calm, predictable homes.',NULL,
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2010','PET-CAT-2010','Pepper','cats','cats','breed-american-shorthair','american-shorthair','American Shorthair',
   current_date - interval '12 months', 12,'female',4.1,'Silver tabby','medium','Classic silver tabby markings',
   'Pepper is an easy-going American Shorthair — healthy, adaptable and low-fuss. A dependable choice for first-time cat owners.',
   'Easy-going, adaptable, gentle','Weekly brushing; self-entertains well; watch portions to keep her trim.',NULL,
   25000000,30000000,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

-- ------------------------------------------------------------ cats 11-20
  ('pet-cat-2011','PET-CAT-2011','Sage','cats','cats','breed-abyssinian','abyssinian','Abyssinian',
   current_date - interval '8 months', 8,'male',3.5,'Ruddy','medium','Ticked agouti coat; lithe build',
   'Sage is a busy, athletic Abyssinian — always in motion and endlessly curious. He needs vertical space and an owner who enjoys an interactive cat.',
   'Active, curious, playful','Daily interactive play; climbing trees and shelves; minimal grooming.',NULL,
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2012','PET-CAT-2012','Jasper','cats','cats','breed-birman','birman','Birman',
   current_date - interval '10 months', 10,'male',4.4,'Seal point','medium','Blue eyes; white-gloved paws; silky coat',
   'Jasper is a sweet Birman — patient, gentle and people-oriented with trademark white gloves and striking blue eyes.',
   'Sweet, patient, sociable','Silky single coat — comb weekly; indoor lifestyle suits this trusting breed.',NULL,
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2013','PET-CAT-2013','Misty','cats','cats','breed-norwegian-forest-cat','norwegian-forest-cat','Norwegian Forest Cat',
   current_date - interval '13 months', 13,'female',5.2,'Grey & white','large','Water-resistant double coat; tufted paws',
   'Misty is a calm, hardy Norwegian Forest Cat — a gentle climber with a magnificent weatherproof coat who enjoys both company and independence.',
   'Calm, hardy, independent','Weekly brushing, more in moult season; loves tall climbing spots; slower-maturing large breed.',NULL,
   65000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2014','PET-CAT-2014','Aurora','cats','cats','breed-turkish-angora','turkish-angora','Turkish Angora',
   current_date - interval '9 months', 9,'female',3.0,'White','small','Fine silky coat; plumed tail',
   'Aurora is a graceful Turkish Angora — elegant, playful and surprisingly fond of water. She bonds closely and stays kittenish for years.',
   'Graceful, playful, affectionate','Fine silky coat needs only weekly combing; active — provide play and climbing.',NULL,
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2015','PET-CAT-2015','Suki','cats','cats','breed-exotic-shorthair','exotic-shorthair','Exotic Shorthair',
   current_date - interval '11 months', 11,'female',4.0,'Cream','medium','Plush teddy-bear coat; flat face',
   'Suki is a calm Exotic Shorthair — all the sweet Persian temperament in a short, teddy-bear coat that needs only weekly care.',
   'Calm, sweet, quiet','Weekly combing; daily eye cleaning (flat-faced breed); indoor lifestyle.','Brachycephalic — routine eye care needed.',
   50000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2016','PET-CAT-2016','Ziggy','cats','cats','breed-burmese','burmese','Burmese',
   current_date - interval '8 months', 8,'male',3.8,'Sable','small','Satin sable coat; golden eyes',
   'Ziggy is a people-loving Burmese — playful, trusting and kittenish well into adulthood. He wants to be in the middle of family life.',
   'People-loving, playful, trusting','Minimal grooming; daily play; dislikes long solitude — suit a home with company.',NULL,
   40000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2017','PET-CAT-2017','Pearl','cats','cats','breed-devon-rex','devon-rex','Devon Rex',
   current_date - interval '9 months', 9,'female',2.9,'White','small','Wavy pixie coat; oversized ears',
   'Pearl is a mischievous Devon Rex — an elfin, wave-coated clown who perches on shoulders and learns routines fast.',
   'Mischievous, devoted, active','Minimal grooming — wipe coat occasionally; big ears need weekly checks; keeps warm — feels the cold.',NULL,
   65000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2018','PET-CAT-2018','Maple','cats','cats','breed-oriental-shorthair','oriental-shorthair','Oriental Shorthair',
   current_date - interval '10 months', 10,'female',3.4,'Ebony','medium','Sleek ebony coat; large ears',
   'Maple is a sleek, talkative Oriental Shorthair — athletic, affectionate and opinionated. She thrives on attention and conversation.',
   'Talkative, athletic, affectionate','Minimal grooming; daily interactive play; highly social — avoid long solitary days.',NULL,
   45000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2019','PET-CAT-2019','Juno','cats','cats','breed-himalayan','himalayan','Himalayan',
   current_date - interval '12 months', 12,'female',4.3,'Seal point','medium','Long coat with dark points; blue eyes',
   'Juno is a placid Himalayan — gentle, quiet and decorative, combining Persian calm with Siamese colourpoints. She needs a groomed, indoor, unhurried home.',
   'Placid, gentle, quiet','Daily combing; flat-faced — daily eye care; indoor lifestyle only.','Long coat + flat face — daily grooming commitment.',
   40000000,NULL,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.'),

  ('pet-cat-2020','PET-CAT-2020','Hazel','cats','cats','breed-domestic-shorthair','domestic-shorthair','Domestic Shorthair',
   current_date - interval '14 months', 14,'female',3.9,'Tortoiseshell','medium','Tortoiseshell coat; bright amber eyes',
   'Hazel is a confident tortoiseshell Domestic Shorthair — robust, playful and full of tortie personality. Mixed-ancestry cats like her are often hardy and long-lived.',
   'Confident, playful, independent','Weekly brushing; standard play and enrichment; no breed-specific care needs.',NULL,
   8000000,12000000,'NGN','draft',false,false,false,false,'Pending veterinary verification.','pending',false,false,false,false,'catalogue-seed-0018','Draft — indicative NGN estimate. DOB estimated.')
on conflict do nothing;

-- ==================================================== medical scaffolds
-- One pending placeholder per section for EVERY animal that lacks that section
-- — covers the 40 seeds AND existing records (Zara, Rio) without touching any
-- existing medical rows. No clinical data is invented: status='not_submitted',
-- no dates, providers, vets, results or certificate numbers.
-- Deterministic ids → reruns conflict-skip, never duplicate.

-- (a) baseline examination — checklist for the first vet visit
insert into public.medical_records (id, "animalId", "recordType", status, findings, "internalNotes")
select 'med-' || a.id || '-examination', a.id, 'examination', 'not_submitted',
 'Pending first PawMart veterinary examination.',
 'RECOMMENDED exam checklist (not yet performed): general physical, body condition score, weight baseline, heart/lung auscultation, dental check, skin & coat, joint/gait screen, parasite screen. Attach clinic report after the visit.'
from public.animals a
where not exists (
  select 1 from public.medical_records m
  where m."animalId" = a.id and m."recordType" = 'examination')
on conflict do nothing;

-- (b) vaccination — species-appropriate RECOMMENDED schedule, none administered
insert into public.medical_records (id, "animalId", "recordType", status, "internalNotes")
select 'med-' || a.id || '-vaccination', a.id, 'vaccination', 'not_submitted',
 case when a."categorySlug" = 'dogs'
   then 'RECOMMENDED schedule only — no vaccinations recorded yet. Typical dog protocol: DHPP core series + rabies per Nigerian veterinary guidance; confirm history with breeder documentation before marking vaccinated.'
   else 'RECOMMENDED schedule only — no vaccinations recorded yet. Typical cat protocol: FVRCP core series + rabies per veterinary guidance; confirm history with breeder documentation before marking vaccinated.'
 end
from public.animals a
where not exists (
  select 1 from public.medical_records m
  where m."animalId" = a.id and m."recordType" = 'vaccination')
on conflict do nothing;

-- (c) deworming — status unknown, recommended schedule
insert into public.medical_records (id, "animalId", "recordType", status, "internalNotes")
select 'med-' || a.id || '-deworming', a.id, 'deworming', 'not_submitted',
 'Deworming status unknown — no treatment recorded. RECOMMENDED: vet-approved anthelmintic; puppies/kittens typically every 2–3 weeks to 12–16 weeks then monthly; adults quarterly. Record product, dose and date after administration.'
from public.animals a
where not exists (
  select 1 from public.medical_records m
  where m."animalId" = a.id and m."recordType" = 'deworming')
on conflict do nothing;

-- (d) parasite prevention — recommendation only
insert into public.medical_records (id, "animalId", "recordType", status, "internalNotes")
select 'med-' || a.id || '-parasite', a.id, 'parasite_treatment', 'not_submitted',
 'Ectoparasite prevention not yet recorded. RECOMMENDED: monthly vet-approved flea/tick preventative appropriate to species and weight. Record product and date after administration.'
from public.animals a
where not exists (
  select 1 from public.medical_records m
  where m."animalId" = a.id and m."recordType" = 'parasite_treatment')
on conflict do nothing;
