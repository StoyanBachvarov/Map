-- Create a function to update the updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Create the trigger on the locations table
create trigger handle_locations_updated_at
  before update on public.locations
  for each row
  execute function public.handle_updated_at();
