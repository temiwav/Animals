-- HOTFIX: live profiles.role default was found set to 'superAdmin',
-- which violates the check (role in ('customer','staff')) and makes EVERY
-- public signup fail — and, if the check were ever relaxed, would promote
-- every registrant to profile-level superAdmin. Restore the intended default.
-- No rows are modified; only the column default changes.

alter table public.profiles alter column role set default 'customer';
