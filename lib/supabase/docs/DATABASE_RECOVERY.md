# 🆘 Database Recovery Guide

## สถานการณ์: Database หาย หรือต้องสร้างใหม่

ถ้า Supabase project ของคุณ pause เกิน 90 วัน หรือข้อมูลหาย คุณสามารถสร้าง database ใหม่ได้ภายใน 5 นาที!

---

## 🚀 วิธีสร้าง Database ใหม่

### ขั้นตอนที่ 1: สร้าง Supabase Project ใหม่

1. ไปที่ [app.supabase.com](https://app.supabase.com)
2. คลิก **New Project**
3. ตั้งชื่อ project (เช่น `trip-planner-v2`)
4. ตั้ง Database Password (เก็บไว้ปลอดภัย!)
5. เลือก Region (แนะนำ: Southeast Asia - Singapore)
6. คลิก **Create new project**
7. รอ 2-3 นาที ให้ project สร้างเสร็จ

---

### ขั้นตอนที่ 2: Run Migration

#### วิธีที่ 1: ใช้ QUICK_RESTORE.sql (แนะนำ - เร็วที่สุด)

1. ไปที่ Supabase Dashboard
2. เลือก project ที่สร้างใหม่
3. ไปที่ **SQL Editor** (เมนูซ้าย)
4. คลิก **New Query**
5. เปิดไฟล์ `supabase/migrations/QUICK_RESTORE.sql` จาก repo
6. **Copy ทั้งหมด** (Ctrl+A, Ctrl+C)
7. **Paste** ใน SQL Editor (Ctrl+V)
8. คลิก **Run** หรือกด `Ctrl+Enter`
9. รอ 5-10 วินาที
10. เห็น ✅ "Tables created successfully!" = สำเร็จ!

---

#### วิธีที่ 2: ใช้ 001_initial_schema.sql (แบบเต็ม)

เหมือนวิธีที่ 1 แต่ใช้ไฟล์ `supabase/migrations/001_initial_schema.sql` แทน

**ข้อดี:**
- มี RLS policies ครบทุก table
- มี indexes สำหรับ performance
- มี comments อธิบายแต่ละส่วน

---

### ขั้นตอนที่ 3: Enable RLS Policies (ถ้ายังไม่มี)

ถ้าใช้ QUICK_RESTORE.sql ต้องเพิ่ม RLS policies เอง:

1. ใน SQL Editor ให้รันคำสั่งนี้:

```sql
-- Enable RLS on all tables
alter table profiles enable row level security;
alter table trips enable row level security;
alter table trip_members enable row level security;
alter table availability enable row level security;
alter table friends enable row level security;
alter table notifications enable row level security;
alter table trip_polls enable row level security;
alter table poll_votes enable row level security;
alter table expenses enable row level security;
alter table split_bills enable row level security;
```

2. จากนั้นรัน policies จากไฟล์ `001_initial_schema.sql` (ส่วน "RLS Policies")

---

### ขั้นตอนที่ 4: อัพเดท Environment Variables

1. เปิดไฟล์ `.env.local` ในโปรเจกต์
2. ไปที่ Supabase Dashboard → Settings → API
3. คัดลอก **Project URL** และ **anon public key**
4. อัพเดทใน `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

### ขั้นตอนที่ 5: อัพเดท Vercel (ถ้า deploy แล้ว)

1. ไปที่ [vercel.com](https://vercel.com)
2. เลือกโปรเจกต์
3. Settings → Environment Variables
4. Edit ค่า:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. คลิก **Save**
6. Redeploy: Deployments → ล่าสุด → ... → Redeploy

---

### ขั้นตอนที่ 6: ทดสอบ

1. เปิดเว็บ (local หรือ production)
2. ลอง Sign up account ใหม่
3. ลองสร้าง trip
4. ตรวจสอบว่าทุกอย่างทำงานปกติ

---

## ✅ Checklist

- [ ] สร้าง Supabase project ใหม่
- [ ] รัน QUICK_RESTORE.sql หรือ 001_initial_schema.sql
- [ ] Enable RLS policies
- [ ] อัพเดท .env.local
- [ ] อัพเดท Vercel environment variables
- [ ] Redeploy on Vercel
- [ ] ทดสอบการทำงาน

---

## 🔄 กรณีมีข้อมูลเก่าอยู่

### Backup ข้อมูลก่อน (ถ้าทำได้)

1. ไปที่ Supabase Dashboard (project เก่า)
2. Database → Backups
3. คลิก **Download** backup ล่าสุด
4. เก็บไฟล์ไว้ปลอดภัย

### Restore ข้อมูล

1. สร้าง database ใหม่ตาม steps ข้างบน
2. Restore จาก backup:
   - Database → Backups
   - Upload backup file
   - คลิก **Restore**

---

## 📦 ไฟล์ที่เกี่ยวข้อง

```
project/
├── supabase/
│   └── migrations/
│       ├── README.md                 # คำแนะนำโดยละเอียด
│       ├── 001_initial_schema.sql    # Migration แบบเต็ม
│       └── QUICK_RESTORE.sql         # Migration แบบย่อ (เร็ว)
├── scripts/
│   └── migrate.js                    # Script ช่วยเตือน
└── .env.local                        # Environment variables
```

---

## 🆘 แก้ปัญหา

### "relation already exists"
✅ **ปกติ** - table มีอยู่แล้ว ข้ามได้

### "permission denied"
❌ ตรวจสอบว่า login Supabase แล้ว

### "syntax error"
❌ ตรวจสอบว่า copy SQL ครบทั้งหมด

### "RLS policy conflict"
❌ ลบ policy เก่าก่อน:
```sql
drop policy if exists "policy_name" on table_name;
```

---

## 💡 Tips

1. **เก็บไฟล์ SQL ไว้ใน repo** - สำคัญมาก!
2. **Backup ทุกสัปดาห์** - ถ้าใช้งานจริง
3. **ใช้ GitHub Actions keep-alive** - ป้องกัน auto-pause
4. **Test migration ใน development ก่อน** - อย่า test บน production

---

## 📞 ขอความช่วยเหลือ

ถ้าติดปัญหา:
1. เช็ค [Supabase Docs](https://supabase.com/docs)
2. ดู error logs ใน SQL Editor
3. ถาม AI ได้เลย!

---

**สร้างโดย ❤️ เพื่อให้กู้ข้อมูลได้ง่ายที่สุด**