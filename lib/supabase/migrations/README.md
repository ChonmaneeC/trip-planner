# 🗄️ Database Migrations

This folder contains SQL migration files for the Trip Planner database.

## 📁 Migration Files

### `001_initial_schema.sql`
Complete database schema including:
- ✅ All tables (profiles, trips, trip_members, availability, etc.)
- ✅ Row Level Security (RLS) policies
- ✅ Indexes for performance
- ✅ RPC functions (search users by email)

## 🚀 How to Run Migrations

### Option 1: Supabase Dashboard (Manual)

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to **SQL Editor**
4. Click **New Query**
5. Copy and paste the content of `001_initial_schema.sql`
6. Click **Run** or press `Ctrl+Enter`

### Option 2: Supabase CLI (Automated)

```bash
# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Link to your project
supabase link --project-ref your-project-ref

# Run migrations
supabase db push
```

### Option 3: Using provided script

```bash
# Run the migration script
npm run db:migrate
```

## 🔄 Migration Order

**Always run migrations in order:**
1. `001_initial_schema.sql` - Creates all tables and policies

## 📋 What Gets Created

### Tables:
- `profiles` - User profiles
- `trips` - Trip information
- `trip_members` - Trip participants
- `availability` - Date availability
- `friends` - Friend connections
- `notifications` - Activity notifications
- `trip_polls` - Date voting polls
- `poll_votes` - Poll responses
- `expenses` - Trip expenses
- `split_bills` - Bill splitting

### Security:
- ✅ Row Level Security (RLS) on all tables
- ✅ Policies for read/write access
- ✅ User-specific data isolation

### Performance:
- ✅ Indexes on frequently queried columns
- ✅ Foreign key constraints
- ✅ Unique constraints

## ⚠️ Important Notes

1. **Run once per database** - Don't run the same migration twice
2. **Backup first** - Always backup before running migrations on production
3. **Test locally** - Test migrations on a development database first
4. **Check errors** - Review any error messages carefully

## 🆘 Troubleshooting

### "relation already exists"
- Migration already run - skip this file

### "permission denied"
- Make sure you're logged in to Supabase
- Check your project permissions

### "syntax error"
- Copy the entire file content
- Don't modify the SQL

## 📝 Creating New Migrations

When adding new features:

```bash
# Create new migration file
touch supabase/migrations/002_add_new_feature.sql
```

Name format: `{number}_{description}.sql`

Example:
- `002_add_comments_table.sql`
- `003_add_photos_table.sql`

## 🔗 Useful Links

- [Supabase SQL Editor](https://app.supabase.com)
- [Supabase Docs](https://supabase.com/docs)
- [PostgreSQL Docs](https://www.postgresql.org/docs/)