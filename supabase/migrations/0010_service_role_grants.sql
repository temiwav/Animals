-- 0010_service_role_grants.sql
-- service_role (the Worker + admin scripts) had EXECUTE on rpc_* functions but
-- NO table privileges in this project — every PostgREST table read/write with
-- the service key failed 42501. Grant once, explicitly.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
