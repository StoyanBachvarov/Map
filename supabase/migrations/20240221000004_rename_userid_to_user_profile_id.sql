-- Rename column user_id to user_profile_id in locations table
alter table public.locations rename column user_id to user_profile_id;

-- Postgres automatically updates the policies that reference this column, 
-- but we might want to update the Foreign Key if we want to be explicit about the relationship 
-- to the user_profiles table instead of auth.users, or just leave it referencing auth.users.
-- The user request is just to rename the column.

-- Just in case, let's verify/recreate the index that was on user_id
-- The index "locations_user_id_idx" might need renaming for consistency, though not strictly required.
alter index if exists locations_user_id_idx rename to locations_user_profile_id_idx;
