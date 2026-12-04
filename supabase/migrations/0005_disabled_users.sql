-- Disabled users: every row-level-security check goes through these two helpers,
-- so returning null for an inactive profile locks that user out of all data immediately,
-- even if their session token is still valid.
create or replace function auth_org() returns uuid
language sql stable security definer set search_path = public as
$$ select org_id from profiles where id = auth.uid() and active $$;

create or replace function auth_role() returns app_role
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and active $$;
