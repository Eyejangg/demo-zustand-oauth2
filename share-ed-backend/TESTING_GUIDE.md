# 🧪 คู่มือเทสต์ — Share-ED Backend

ขั้นตอนเทสต์ทีละ step ตั้งแต่เริ่มต้นจนข้อมูลเข้า Database

---

## ขั้นตอนที่ 1: ตั้งค่า PostgreSQL

### 1.1 เช็คว่า PostgreSQL ติดตั้งแล้วหรือยัง

เปิด Terminal แล้วรัน:

```bash
psql --version
```

ถ้าได้ `psql (PostgreSQL) 16.x` = ติดตั้งแล้ว ✅
ถ้าได้ error = ยังไม่ได้ติดตั้ง → ดาวน์โหลดจาก https://www.postgresql.org/download/windows/

### 1.2 เข้า PostgreSQL

```bash
psql -U postgres
```

จะถามรหัสผ่าน → ใส่รหัสที่ตั้งตอนติดตั้ง PostgreSQL

> ⚠️ **จำรหัสนี้ไว้** เพราะต้องใส่ใน `.env` ตรง `DB_PASSWORD`

### 1.3 สร้าง Database

```sql
CREATE DATABASE share_ed;
```

ตรวจสอบว่าสร้างสำเร็จ:

```sql
\l
```

ต้องเห็น `share_ed` ในรายการ

### 1.4 เชื่อมต่อเข้า Database

```sql
\c share_ed
```

จะเห็น: `You are now connected to database "share_ed"`

### 1.5 สร้างตาราง users

Copy ทั้งก้อนนี้ วางใน Terminal:

```sql
CREATE TABLE users (
  user_id SERIAL PRIMARY KEY,
  google_id VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(255),
  profile_image TEXT,
  role VARCHAR(50) DEFAULT 'member',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

ตรวจสอบว่าสร้างสำเร็จ:

```sql
\dt
```

ต้องเห็น `users` ในรายการ

```sql
\d users
```

จะเห็นรายละเอียดคอลัมน์ทั้งหมด

---

## ขั้นตอนที่ 2: ตั้งค่า Google OAuth2

### 2.1 เข้า Google Cloud Console

เปิด https://console.cloud.google.com/

### 2.2 สร้าง Project (ถ้ายังไม่มี)

1. กดปุ่ม **Select a project** (ด้านบน) → **New Project**
2. ตั้งชื่อ เช่น `Share-ED` → กด **Create**

### 2.3 เปิด OAuth consent screen

1. ไปที่ **APIs & Services** → **OAuth consent screen**
2. เลือก **External** → กด **Create**
3. ใส่ข้อมูล:
   - App name: `Share-ED`
   - User support email: อีเมลของคุณ
   - Developer contact: อีเมลของคุณ
4. กด **Save and Continue** ไปจนจบ

### 2.4 สร้าง OAuth2 Credentials

1. ไปที่ **APIs & Services** → **Credentials**
2. กด **+ CREATE CREDENTIALS** → **OAuth client ID**
3. Application type: **Web application**
4. ตั้งชื่อ: `Share-ED Web Client`
5. **Authorized JavaScript origins**: เพิ่ม `http://localhost:5173`
6. **Authorized redirect URIs**: เพิ่ม `http://localhost:5173`
7. กด **Create**
8. **จดค่านี้ไว้:**t
   - Client ID: `xxxxxxxxxx.apps.googleusercontent.com`
   - Client Secret: `GOCSPX-xxxxxxxxxx`

---

## ขั้นตอนที่ 3: ตั้งค่า .env

เปิดไฟล์ `.env` แล้วแก้ค่าให้ตรง:

```env
PORT=5000
BASE_URL=http://localhost:5173
SECRET=your_jwt_secret_here        ← เปลี่ยนเป็นค่าลับอะไรก็ได้
NODE_ENV=development

# PostgreSQL
DB_USER=postgres
DB_HOST=localhost
DB_NAME=mydb
DB_PASSWORD=your_password_here      ← ใส่รหัสจริงที่ตั้งตอนติดตั้ง
DB_PORT=5432

# Google OAuth2
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5173
```

---

## ขั้นตอนที่ 4: เทสต์เชื่อมต่อ Database

### 4.1 รัน server

```bash
npm start
```

ถ้าเห็น:

```
Connected to PostgreSQL database
Server is running on http://localhost:5000
```

= เชื่อมต่อ DB สำเร็จ ✅

### 4.2 ถ้า error

| Error                                | แก้ยังไง                                                   |
| ------------------------------------ | ---------------------------------------------------------- |
| `password authentication failed`     | เช็ค `DB_PASSWORD` ใน `.env`                               |
| `database "share_ed" does not exist` | รัน `CREATE DATABASE share_ed;` ใน psql                    |
| `connect ECONNREFUSED`               | PostgreSQL ยังไม่ได้เปิด → เปิด pgAdmin หรือ start service |

---

## ขั้นตอนที่ 5: เทสต์ Google Login (End-to-End)

> ⚠️ API `/google` ต้องมี Frontend ส่ง authorization code มา — ไม่สามารถเทสต์ด้วย Postman โดยตรง

### 5.1 เปิด Frontend

```bash
cd ../share-ed-frontend
npm run dev
```

เปิด http://localhost:5173

### 5.2 กดปุ่ม Google Login

1. กดปุ่ม Login with Google
2. เลือก Google account
3. Frontend จะส่ง `code` ไปที่ `POST /api/v1/user/google`
4. Backend แลก code → สร้าง user → set cookie

### 5.3 ตรวจสอบว่าข้อมูลเข้า Database

เปิด psql แล้วรัน:

```sql
\c share_ed
SELECT * FROM users;
```

ถ้าเห็นข้อมูล user → สำเร็จ! ✅

```
 user_id |     google_id     |        email        | username  |  role   |
---------+-------------------+---------------------+-----------+---------+
       1 | 1098712345678     | you@gmail.com       | Your Name | member  |
```

### 5.4 ตรวจสอบ Cookie ใน Browser

1. เปิด DevTools (F12)
2. ไปที่ tab **Application** → **Cookies** → `http://localhost:5173`
3. ต้องเห็น cookie ชื่อ `jwt` ✅

---

## ขั้นตอนที่ 6: เทสต์ API อื่นๆ (Postman / Thunder Client)

หลังจาก Login สำเร็จแล้ว เทสต์ API ที่เหลือได้ผ่าน **Thunder Client** (VS Code Extension):

### 6.1 ติดตั้ง Thunder Client

1. กด `Ctrl+Shift+X` ใน VS Code
2. ค้นหา `Thunder Client` → กด Install

### 6.2 เทสต์ Check Auth

```
Method: GET
URL:    http://localhost:5000/api/v1/user/me
```

**ตั้ง Cookie:**

- Tab **Headers** → เพิ่ม `Cookie` : `jwt=<token จาก browser>`

> **วิธีดู token:** DevTools → Application → Cookies → copy ค่า `jwt`

**ผลลัพธ์ที่คาดหวัง:**

```json
{
  "user_id": 1,
  "email": "you@gmail.com",
  "username": "Your Name",
  "role": "member"
}
```

### 6.3 เทสต์ Update Profile

```
Method:  PUT
URL:     http://localhost:5000/api/v1/user/profile
Headers: Content-Type: application/json
         Cookie: jwt=<token>
Body:
{
  "username": "ชื่อใหม่"
}
```

**จากนั้นเช็คใน Database:**

```sql
SELECT username FROM users WHERE user_id = 1;
```

ต้องเห็นชื่อเปลี่ยน ✅

### 6.4 เทสต์ Logout

```
Method: POST
URL:    http://localhost:5000/api/v1/user/logout
```

หลัง logout → ลองเรียก `GET /me` อีกครั้ง → ต้องได้ `401 Unauthorized` ✅

---

## สรุป Checklist

- [ ] PostgreSQL ติดตั้งแล้ว
- [ ] สร้าง Database `share_ed` แล้ว
- [ ] สร้างตาราง `users` แล้ว
- [ ] ตั้งค่า Google OAuth2 ใน Google Cloud Console แล้ว
- [ ] ใส่ค่าจริงใน `.env` แล้ว
- [ ] `npm start` → เห็น `Connected to PostgreSQL database`
- [ ] Frontend กด Google Login → ข้อมูล user เข้า Database
- [ ] `GET /me` → ได้ข้อมูล user
- [ ] `PUT /profile` → ชื่อเปลี่ยนใน Database
- [ ] `POST /logout` → cookie ถูกลบ → `GET /me` ได้ 401
