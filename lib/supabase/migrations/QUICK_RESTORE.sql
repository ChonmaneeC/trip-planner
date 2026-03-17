-- =============================================
-- QUICK RESTORE SCRIPT
-- =============================================
-- This script contains ONLY the essential tables
-- Use this for quick database restoration
-- =============================================

-- Drop existing tables (if recreating)
-- UNCOMMENT ONLY IF YOU WANT TO START FRESH
-- drop table if exists split_bills cascade;
-- drop table if exists expenses cascade;
-- drop table if exists poll_votes cascade;
-- drop table if exists trip_polls cascade;
-- drop table if exists notifications cascade;
-- drop table if exists friends cascade;
-- drop table if exists availability cascade;
-- drop table if exists trip_members cascade;
-- drop table if exists trips cascade;
-- drop table if exists profiles cascade;

-- Enable extensions
create extension if not exists "uuid-ossp";

-- PROFILES
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  display_name text,
  created_at timestamptz default now(),
  deleted_at timestamptz
);

-- TRIPS
create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references profiles(id) on delete cascade not null,
  selected_months text[] default '{}',
  budget decimal(10,2) default 0,
  currency text default 'THB',
  exchange_rate decimal(10,4) default 1,
  finalized_dates date[] default '{}',
  finalized_at timestamptz,
  trip_notes text,
  created_at timestamptz default now()
);

-- TRIP MEMBERS
create table if not exists trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  joined_at timestamptz default now(),
  unique(trip_id, user_id)
);

-- AVAILABILITY
create table if not exists availability (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  date date not null,
  status text not null check (status in ('available', 'unavailable', 'tentative', 'morning', 'afternoon', 'evening')),
  created_at timestamptz default now(),
  unique(trip_id, user_id, date)
);

-- FRIENDS
create table if not exists friends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  friend_id uuid references profiles(id) on delete cascade not null,
  status text not null check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  unique(user_id, friend_id)
);

-- NOTIFICATIONS
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  sender_id uuid references profiles(id) on delete set null,
  trip_id uuid references trips(id) on delete cascade,
  type text not null,
  content text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

-- TRIP POLLS
create table if not exists trip_polls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  poll_dates jsonb not null default '[]'::jsonb,
  trip_duration int default 1,
  created_at timestamptz default now(),
  unique(trip_id)
);

-- POLL VOTES
create table if not exists poll_votes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  voted_date date not null,
  created_at timestamptz default now(),
  unique(trip_id, user_id, voted_date)
);

-- EXPENSES
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  category text not null,
  description text not null,
  amount decimal(10,2) not null,
  currency text default 'THB',
  exchange_rate decimal(10,4) default 1,
  paid_by uuid references profiles(id) on delete cascade not null,
  created_at timestamptz default now()
);

-- SPLIT BILLS
create table if not exists split_bills (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  created_by uuid references profiles(id) on delete cascade not null,
  title text not null,
  total_amount decimal(10,2) not null,
  currency text default 'THB',
  exchange_rate decimal(10,4) default 1,
  vat_percent decimal(5,2) default 0,
  split_type text not null check (split_type in ('equal', 'custom')),
  participants jsonb not null default '[]'::jsonb,
  food_items jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- SEARCH FUNCTION
create or replace function search_users_by_email(search_email text)
returns table (id uuid, email text, display_name text) as $$
begin
  return query
  select p.id, p.email, p.display_name
  from profiles p
  where p.email ilike '%' || search_email || '%'
    and p.deleted_at is null
    and p.id != auth.uid()
  limit 10;
end;
$$ language plpgsql security definer;

-- Success message
select '✅ Tables created successfully!' as status;