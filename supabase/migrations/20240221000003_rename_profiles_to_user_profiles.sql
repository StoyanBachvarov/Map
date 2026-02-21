-- Rename table
alter table public.profiles rename to user_profiles;

-- Rename policies (optional, but good for clarity)
-- Note: Postgres automatically updates the table reference in the policy, but the policy name remains "Users can insert their own profile"

-- Update the handle_new_user function to use the new table name
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.user_profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;
