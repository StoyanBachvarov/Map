# Locations on the Map - Database Setup & Instructions

This document outlines the database schema, security policies, and usage instructions for the "Locations on the Map" application using Supabase.

## 1. Database Schema

The application uses two primary tables: `public.locations` and `public.profiles`.

### Table: `public.locations`

| Column            | Type                     | Constraints                                   | Description                                      |
|-------------------|--------------------------|-----------------------------------------------|--------------------------------------------------|
| `id`              | `uuid`                   | `primary key`, `default gen_random_uuid()`    | Unique identifier for the location.              |
| `user_profile_id` | `uuid`                   | `not null`, `references auth.users(id)`       | Links the location to a specific registered user.|
| `latitude`        | `double precision`       | `not null`                                    | GPS Latitude.                                    |
| `longitude`       | `double precision`       | `not null`                                    | GPS Longitude.                                   |
| `title`           | `text`                   | `not null`                                    | Title or name of the location.                   |
| `description`     | `text`                   | `nullable`                                    | Optional description or notes.                   |
| `created_at`      | `timestamptz`            | `default now()`                               | Timestamp of creation.                           |
| `updated_at`      | `timestamptz`            | `default now()`                               | Timestamp of last update (auto-managed).         |

### Table: `public.user_profiles`

| Column        | Type                     | Constraints                                   | Description                                      |
|Data Type| | | |
|---------------|--------------------------|-----------------------------------------------|--------------------------------------------------|
| `id`          | `uuid`                   | `primary key`, `references auth.users(id)`    | Links 1:1 with `auth.users`.                     |
| `email`       | `text`                   | `nullable`                                    | User's email address.                            |
| `full_name`   | `text`                   | `nullable`                                    | User's full name.                                |
| `avatar_url`  | `text`                   | `nullable`                                    | URL to user's avatar image.                      |
| `created_at`  | `timestamptz`            | `default now()`                               | Timestamp of creation.                           |
| `updated_at`  | `timestamptz`            | `default now()`                               | Timestamp of last update (auto-managed).         |

## 2. Security (Row Level Security)

Row Level Security (RLS) is **enabled** on both tables.

### `locations` Policies

-   **Select (Read):** Users can only see rows where `user_profile_id` matches their own authentication ID.
-   **Insert (Create):** Users can only insert rows where `user_profile_id` matches their own authentication ID.
-   **Update:** Users can only update their own rows.
-   **Delete:** Users can only delete their own rows.

### `user_profiles` Policies

-   **Select (Read):** Publicly viewable (`true`).
-   **Insert (Create):** Users can insert their own profile (`auth.uid() = id`).
-   **Update:** Users can update their own profile (`auth.uid() = id`).

## 3. Automation & Triggers

-   **`handle_updated_at`**: Automatically updates the `updated_at` column on modification for both tables.
-   **`handle_new_user`**: Automatically creates a row in `public.user_profiles` whenever a new user signs up in `auth.users`. It copies `email`, `full_name`, and `avatar_url` from `auth.users` metadata.

## 4. Migrations

Database changes are tracked via SQL files in the `supabase/migrations/` directory.

-   `20240221000000_create_locations_schema.sql`: Sets up `locations` table & policies.
-   `20240221000001_add_updated_at_trigger.sql`: Adds auto-update trigger logic.
-   `20240221000002_create_profiles_schema.sql`: Sets up `profiles` table, policies, and auto-creation trigger.
-   `20240221000003_rename_profiles_to_user_profiles.sql`: Renames `profiles` to `user_profiles` and updates `handle_new_user`.

## 5. Usage with Supabase Client

### Fetching User's Locations

```javascript
const { data, error } = await supabase
  .from('locations')
  .select('*')
  .order('created_at', { ascending: false });
```

### Fetching a User's Profile

```javascript
const { data, error } = await supabase
  .from('user_profiles')
  .select('*')
  .eq('id', 'USER_UUID')
  .single();
```

### Updating Profile

```javascript
const { error } = await supabase
  .from('user_profiles')
  .update({ full_name: 'Jane Doe' })
  .eq('id', supabase.auth.user().id);
```
