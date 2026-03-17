-- =============================================
-- Trip Planner Database Schema
-- Version: 1.0
-- Description: Complete database setup with all tables and RLS policies
-- =============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- =============================================
-- 1. PROFILES TABLE
-- =============================================
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  display_name text,
  created_at timestamptz default now(),
  deleted_at timestamptz
);

alter table profiles enable row level security;

create policy "Public profiles are viewable by everyone"
  on profiles for select
  using (deleted_at is null);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

-- =============================================
-- 2. TRIPS TABLE
-- =============================================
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

alter table trips enable row level security;

create policy "Trip members can view trips"
  on trips for select
  using (
    owner_id = auth.uid() or
    exists (
      select 1 from trip_members
      where trip_members.trip_id = trips.id
      and trip_members.user_id = auth.uid()
    )
  );

create policy "Owners can update trips"
  on trips for update
  using (owner_id = auth.uid());

create policy "Users can create trips"
  on trips for insert
  with check (owner_id = auth.uid());

create policy "Owners can delete trips"
  on trips for delete
  using (owner_id = auth.uid());

-- =============================================
-- 3. TRIP MEMBERS TABLE
-- =============================================
create table if not exists trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  joined_at timestamptz default now(),
  unique(trip_id, user_id)
);

alter table trip_members enable row level security;

create policy "Trip members can view members"
  on trip_members for select
  using (
    exists (
      select 1 from trips
      where trips.id = trip_members.trip_id
      and (trips.owner_id = auth.uid() or exists (
        select 1 from trip_members tm
        where tm.trip_id = trips.id
        and tm.user_id = auth.uid()
      ))
    )
  );

create policy "Owners can add members"
  on trip_members for insert
  with check (
    exists (
      select 1 from trips
      where trips.id = trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Owners can remove members"
  on trip_members for delete
  using (
    exists (
      select 1 from trips
      where trips.id = trip_id
      and trips.owner_id = auth.uid()
    )
  );

-- =============================================
-- 4. AVAILABILITY TABLE
-- =============================================
create table if not exists availability (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  date date not null,
  status text not null check (status in ('available', 'unavailable', 'tentative', 'morning', 'afternoon', 'evening')),
  created_at timestamptz default now(),
  unique(trip_id, user_id, date)
);

alter table availability enable row level security;

create policy "Trip members can view availability"
  on availability for select
  using (
    exists (
      select 1 from trip_members
      where trip_members.trip_id = availability.trip_id
      and trip_members.user_id = auth.uid()
    ) or exists (
      select 1 from trips
      where trips.id = availability.trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Trip members can manage own availability"
  on availability for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- =============================================
-- 5. FRIENDS TABLE
-- =============================================
create table if not exists friends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  friend_id uuid references profiles(id) on delete cascade not null,
  status text not null check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  unique(user_id, friend_id)
);

alter table friends enable row level security;

create policy "Users can view own friend requests"
  on friends for select
  using (user_id = auth.uid() or friend_id = auth.uid());

create policy "Users can send friend requests"
  on friends for insert
  with check (user_id = auth.uid());

create policy "Users can update friend status"
  on friends for update
  using (friend_id = auth.uid());

create policy "Users can delete friends"
  on friends for delete
  using (user_id = auth.uid() or friend_id = auth.uid());

-- =============================================
-- 6. NOTIFICATIONS TABLE
-- =============================================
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

alter table notifications enable row level security;

create policy "Users can view own notifications"
  on notifications for select
  using (user_id = auth.uid());

create policy "Users can update own notifications"
  on notifications for update
  using (user_id = auth.uid());

create policy "Users can delete own notifications"
  on notifications for delete
  using (user_id = auth.uid());

create policy "System can create notifications"
  on notifications for insert
  with check (true);

-- =============================================
-- 7. TRIP POLLS TABLE
-- =============================================
create table if not exists trip_polls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  poll_dates jsonb not null default '[]'::jsonb,
  trip_duration int default 1,
  created_at timestamptz default now(),
  unique(trip_id)
);

alter table trip_polls enable row level security;

create policy "Trip members can view polls"
  on trip_polls for select
  using (
    exists (
      select 1 from trip_members
      where trip_members.trip_id = trip_polls.trip_id
      and trip_members.user_id = auth.uid()
    ) or exists (
      select 1 from trips
      where trips.id = trip_polls.trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Trip owners can manage polls"
  on trip_polls for all
  using (
    exists (
      select 1 from trips
      where trips.id = trip_id
      and trips.owner_id = auth.uid()
    )
  );

-- =============================================
-- 8. POLL VOTES TABLE
-- =============================================
create table if not exists poll_votes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  voted_date date not null,
  created_at timestamptz default now(),
  unique(trip_id, user_id, voted_date)
);

alter table poll_votes enable row level security;

create policy "Trip members can view votes"
  on poll_votes for select
  using (
    exists (
      select 1 from trip_members
      where trip_members.trip_id = poll_votes.trip_id
      and trip_members.user_id = auth.uid()
    ) or exists (
      select 1 from trips
      where trips.id = poll_votes.trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Trip members can vote"
  on poll_votes for insert
  with check (
    user_id = auth.uid() and
    exists (
      select 1 from trip_members
      where trip_members.trip_id = trip_id
      and trip_members.user_id = auth.uid()
    )
  );

create policy "Users can delete own votes"
  on poll_votes for delete
  using (user_id = auth.uid());

-- =============================================
-- 9. EXPENSES TABLE
-- =============================================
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

alter table expenses enable row level security;

create policy "Trip members can view expenses"
  on expenses for select
  using (
    exists (
      select 1 from trip_members
      where trip_members.trip_id = expenses.trip_id
      and trip_members.user_id = auth.uid()
    ) or exists (
      select 1 from trips
      where trips.id = expenses.trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Trip members can add expenses"
  on expenses for insert
  with check (
    user_id = auth.uid() and
    exists (
      select 1 from trip_members
      where trip_members.trip_id = trip_id
      and trip_members.user_id = auth.uid()
    )
  );

create policy "Users can delete own expenses"
  on expenses for delete
  using (paid_by = auth.uid());

-- =============================================
-- 10. SPLIT BILLS TABLE
-- =============================================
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

alter table split_bills enable row level security;

create policy "Trip members can view split bills"
  on split_bills for select
  using (
    exists (
      select 1 from trip_members
      where trip_members.trip_id = split_bills.trip_id
      and trip_members.user_id = auth.uid()
    ) or exists (
      select 1 from trips
      where trips.id = split_bills.trip_id
      and trips.owner_id = auth.uid()
    )
  );

create policy "Trip members can create split bills"
  on split_bills for insert
  with check (
    created_by = auth.uid() and
    exists (
      select 1 from trip_members
      where trip_members.trip_id = trip_id
      and trip_members.user_id = auth.uid()
    )
  );

create policy "Creators can update own split bills"
  on split_bills for update
  using (created_by = auth.uid());

create policy "Creators can delete own split bills"
  on split_bills for delete
  using (created_by = auth.uid());

-- =============================================
-- 11. FUNCTION: Search users by email (RPC)
-- =============================================
create or replace function search_users_by_email(search_email text)
returns table (
  id uuid,
  email text,
  display_name text
) as $$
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

-- =============================================
-- INDEXES for Performance
-- =============================================
create index if not exists idx_trip_members_trip_id on trip_members(trip_id);
create index if not exists idx_trip_members_user_id on trip_members(user_id);
create index if not exists idx_availability_trip_id on availability(trip_id);
create index if not exists idx_availability_date on availability(date);
create index if not exists idx_expenses_trip_id on expenses(trip_id);
create index if not exists idx_notifications_user_id on notifications(user_id);
create index if not exists idx_notifications_created_at on notifications(created_at desc);

-- =============================================
-- SUCCESS MESSAGE
-- =============================================
do $$
begin
  raise notice '✅ Database schema created successfully!';
  raise notice '📊 Tables: profiles, trips, trip_members, availability, friends, notifications';
  raise notice '📊 Tables: trip_polls, poll_votes, expenses, split_bills';
  raise notice '🔒 RLS policies enabled on all tables';
  raise notice '⚡ Performance indexes created';
end $$;