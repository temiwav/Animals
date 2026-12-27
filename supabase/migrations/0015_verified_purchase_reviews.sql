-- Reviews must come from a verified purchase: tighten the insert policy so a
-- customer can only review an animal that appears in one of their orders.
-- (Previously any signed-in user could review anything.) Moderation stays
-- admin-only via reviews_admin.
drop policy if exists reviews_own_insert on public.reviews;
create policy reviews_own_insert on public.reviews for insert
  with check (auth.uid() = "customerId" and public.purchased_animal("animalId"));

-- Customers may read the moderation status of their own reviews.
create policy reviews_own_read on public.reviews for select
  using (auth.uid() = "customerId");
