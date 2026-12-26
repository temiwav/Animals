-- 0011_admin_is_superadmin.sql — admin-write scope tightened to superAdmin only.
-- is_admin() previously included storeManager; per the current access policy
-- only the verified superAdmin may perform administrative operations.
-- Read-side is_staff() is unchanged (staff can still read admin views).
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from public.staff_roles
    where user_id = auth.uid() and role = 'superAdmin');
$$;
