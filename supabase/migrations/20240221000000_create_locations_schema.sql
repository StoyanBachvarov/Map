-- Create locations table
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  latitude double precision not null,
  longitude double precision not null,
  title text not null,
  description text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.locations enable row level security;

-- Create policies
create policy "Users can view their own locations"
  on public.locations for select
  using (auth.uid() = user_id);

create policy "Users can insert their own locations"
  on public.locations for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own locations"
  on public.locations for update
  using (auth.uid() = user_id);

create policy "Users can delete their own locations"
  on public.locations for delete
  using (auth.uid() = user_id);

-- Create index for performance on user queries
create index locations_user_id_idx on public.locations(user_id);
