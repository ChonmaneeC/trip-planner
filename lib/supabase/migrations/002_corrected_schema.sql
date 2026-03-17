-- =============================================
-- Trip Planner Database Schema (CORRECTED)
-- Version: 1.1 - Matched with actual production schema
-- =============================================

create extension if not exists "uuid-ossp";

-- =============================================
-- 1. PROFILES
-- =============================================
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text not null,
  created_at timestamptz default now(),
  deleted_at timestamptz
);

alter table profiles enable row level security;

create policy "profiles_select_policy" on profiles for select using (deleted_at is null);
create policy "profiles_update_policy" on profiles for update using (auth.uid() = id);

-- =============================================
-- 2. TRIPS
-- =============================================
create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references profiles(id) not null,
  invite_code text default substr(md5(random()::text), 1, 8) unique,
  created_at timestamptz default now(),
  selected_months jsonb default '[]'::jsonb,
  budget numeric,
  finalized_at timestamptz,
  finalized_dates date[] default '{}'::date[],
  trip_notes text,
  currency text default 'THB',
  exchange_rate numeric default 1
);

alter table trips enable row level security;

create policy "trips_select_policy" on trips for select using (
  owner_id = auth.uid() or
  exists (select 1 from trip_members where trip_members.trip_id = trips.id and trip_members.user_id = auth.uid())
);

create policy "trips_update_policy" on trips for update using (owner_id = auth.uid());
create policy "trips_insert_policy" on trips for insert with check (owner_id = auth.uid());
create policy "trips_delete_policy" on trips for delete using (owner_id = auth.uid());

-- =============================================
-- 3. TRIP MEMBERS
-- =============================================
create table if not exists trip_members (
  trip_id uuid references trips(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  joined_at timestamptz default now(),
  primary key (trip_id, user_id)
);

alter table trip_members enable row level security;

create policy "trip_members_select_policy" on trip_members for select using (
  exists (
    select 1 from trips
    where trips.id = trip_members.trip_id
    and (trips.owner_id = auth.uid() or exists (
      select 1 from trip_members tm
      where tm.trip_id = trips.id and tm.user_id = auth.uid()
    ))
  )
);

create policy "trip_members_insert_policy" on trip_members for insert with check (
  exists (select 1 from trips where trips.id = trip_id and trips.owner_id = auth.uid())
);

create policy "trip_members_delete_policy" on trip_members for delete using (
  exists (select 1 from trips where trips.id = trip_id and trips.owner_id = auth.uid())
);

-- =============================================
-- 4. AVAILABILITY
-- =============================================
create table if not exists availability (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id),
  user_id uuid references profiles(id),
  date date not null,
  status text check (status in ('available', 'unavailable', 'tentative', 'afternoon', 'morning', 'evening')),
  updated_at timestamptz default now()
);

alter table availability enable row level security;

create policy "availability_select_policy" on availability for select using (
  exists (
    select 1 from trip_members
    where trip_members.trip_id = availability.trip_id and trip_members.user_id = auth.uid()
  ) or exists (
    select 1 from trips
    where trips.id = availability.trip_id and trips.owner_id = auth.uid()
  )
);

create policy "availability_all_policy" on availability for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =============================================
-- 5. FRIENDS
-- =============================================
create table if not exists friends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) not null,
  friend_id uuid references profiles(id) not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz default now()
);

alter table friends enable row level security;

create policy "friends_select_policy" on friends for select using (user_id = auth.uid() or friend_id = auth.uid());
create policy "friends_insert_policy" on friends for insert with check (user_id = auth.uid());
create policy "friends_update_policy" on friends for update using (friend_id = auth.uid());
create policy "friends_delete_policy" on friends for delete using (user_id = auth.uid() or friend_id = auth.uid());

-- =============================================
-- 6. NOTIFICATIONS
-- =============================================
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) not null,
  trip_id uuid references trips(id) not null,
  type text not null check (type in ('trip_invite', 'member_joined')),
  message text not null,
  read boolean default false,
  is_read boolean default false,
  created_at timestamptz default now()
);

alter table notifications enable row level security;

create policy "notifications_select_policy" on notifications for select using (user_id = auth.uid());
create policy "notifications_update_policy" on notifications for update using (user_id = auth.uid());
create policy "notifications_delete_policy" on notifications for delete using (user_id = auth.uid());
create policy "notifications_insert_policy" on notifications for insert with check (true);

-- =============================================
-- 7. TRIP POLLS
-- =============================================
create table if not exists trip_polls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) not null unique,
  poll_dates jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  trip_duration integer default 1
);

alter table trip_polls enable row level security;

create policy "trip_polls_select_policy" on trip_polls for select using (
  exists (
    select 1 from trip_members
    where trip_members.trip_id = trip_polls.trip_id and trip_members.user_id = auth.uid()
  ) or exists (
    select 1 from trips
    where trips.id = trip_polls.trip_id and trips.owner_id = auth.uid()
  )
);

create policy "trip_polls_all_policy" on trip_polls for all using (
  exists (select 1 from trips where trips.id = trip_id and trips.owner_id = auth.uid())
);

-- =============================================
-- 8. POLL VOTES
-- =============================================
create table if not exists poll_votes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) not null,
  user_id uuid references profiles(id) not null,
  voted_date date not null,
  created_at timestamptz default now()
);

alter table poll_votes enable row level security;

create policy "poll_votes_select_policy" on poll_votes for select using (
  exists (
    select 1 from trip_members
    where trip_members.trip_id = poll_votes.trip_id and trip_members.user_id = auth.uid()
  ) or exists (
    select 1 from trips
    where trips.id = poll_votes.trip_id and trips.owner_id = auth.uid()
  )
);

create policy "poll_votes_insert_policy" on poll_votes for insert with check (
  user_id = auth.uid() and
  exists (
    select 1 from trip_members
    where trip_members.trip_id = trip_id and trip_members.user_id = auth.uid()
  )
);

create policy "poll_votes_delete_policy" on poll_votes for delete using (user_id = auth.uid());

-- =============================================
-- 9. EXPENSES
-- =============================================
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) not null,
  user_id uuid references profiles(id) not null,
  category text not null,
  description text,
  amount numeric not null,
  paid_by uuid references profiles(id),
  split_type text not null default 'equal' check (split_type in ('equal', 'custom', 'percentage')),
  split_data jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  currency text default 'THB',
  exchange_rate numeric default 1
);

alter table expenses enable row level security;

create policy "expenses_select_policy" on expenses for select using (
  exists (
    select 1 from trip_members
    where trip_members.trip_id = expenses.trip_id and trip_members.user_id = auth.uid()
  ) or exists (
    select 1 from trips
    where trips.id = expenses.trip_id and trips.owner_id = auth.uid()
  )
);

create policy "expenses_insert_policy" on expenses for insert with check (
  user_id = auth.uid() and
  exists (
    select 1 from trip_members
    where trip_members.trip_id = trip_id and trip_members.user_id = auth.uid()
  )
);

create policy "expenses_delete_policy" on expenses for delete using (paid_by = auth.uid());

-- =============================================
-- 10. SPLIT BILLS
-- =============================================
create table if not exists split_bills (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) not null,
  created_by uuid references profiles(id) not null,
  title text not null,
  total_amount numeric not null,
  split_type text not null check (split_type in ('equal', 'custom')),
  participants jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  food_items jsonb default '[]'::jsonb,
  vat_percent numeric default 0,
  currency text default 'THB',
  exchange_rate numeric default 1
);

alter table split_bills enable row level security;

create policy "split_bills_select_policy" on split_bills for select using (
  exists (
    select 1 from trip_members
    where trip_members.trip_id = split_bills.trip_id and trip_members.user_id = auth.uid()
  ) or exists (
    select 1 from trips
    where trips.id = split_bills.trip_id and trips.owner_id = auth.uid()
  )
);

create policy "split_bills_insert_policy" on split_bills for insert with check (
  created_by = auth.uid() and
  exists (
    select 1 from trip_members
    where trip_members.trip_id = trip_id and trip_members.user_id = auth.uid()
  )
);

create policy "split_bills_update_policy" on split_bills for update using (created_by = auth.uid());
create policy "split_bills_delete_policy" on split_bills for delete using (created_by = auth.uid());

-- =============================================
-- RPC FUNCTION
-- =============================================
create or replace function search_users_by_email(search_email text)
returns table (id uuid, display_name text) as $$
begin
  return query
  select p.id, p.display_name
  from profiles p
  join auth.users u on u.id = p.id
  where u.email ilike '%' || search_email || '%'
    and p.deleted_at is null
    and p.id != auth.uid()
  limit 10;
end;
$$ language plpgsql security definer;

-- =============================================
-- INDEXES
-- =============================================
create index if not exists idx_trip_members_trip_id on trip_members(trip_id);
create index if not exists idx_trip_members_user_id on trip_members(user_id);
create index if not exists idx_availability_trip_id on availability(trip_id);
create index if not exists idx_availability_date on availability(date);
create index if not exists idx_expenses_trip_id on expenses(trip_id);
create index if not exists idx_notifications_user_id on notifications(user_id);

-- =============================================
-- SUCCESS
-- =============================================
select '✅ Schema created successfully!' as status;

-- Note:
-- Schema เดิม (001) มี features พิเศษ:

-- sender_id ใน notifications (สำหรับ friend requests)
-- email ใน profiles (สะดวก แต่ไม่จำเป็น)

-- ถ้าต้องการใช้ features เหล่านี้ในอนาคต สามารถรัน migration เพิ่มเติมได้:

-- -- เพิ่ม sender_id ใน notifications
-- alter table notifications add column sender_id uuid references profiles(id) on delete set null;

-- -- เพิ่ม types ใหม่
-- alter table notifications drop constraint notifications_type_check;
-- alter table notifications add constraint notifications_type_check 
--   check (type in ('trip_invite', 'member_joined', 'friend_request', 'friend_accept'));