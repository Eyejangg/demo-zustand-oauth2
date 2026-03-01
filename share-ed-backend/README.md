# 📚 Share-ED Backend — Google OAuth2 + JWT Authentication

ระบบ Authentication ด้วย **Google OAuth2** + **JWT (HTTPOnly Cookie)**
ใช้ **Node.js**, **Express** และ **PostgreSQL** (raw query ผ่าน `pg`)

---

## 📁 โครงสร้างโปรเจกต์ (MVC Pattern)

```
share-ed-backend/
├── configs/
│   └── db.js                  ← เชื่อมต่อ PostgreSQL
├── models/
│   └── User.js                ← SQL queries ทั้งหมด (Model)
├── controllers/
│   └── user.controller.js     ← Business logic (Controller)
├── middlewares/
│   └── auth.middleware.js     ← ตรวจสอบ JWT + Role
├── routers/
│   └── routers.js             ← กำหนด API routes
├── index.js                   ← Entry point ของ server
├── .env                       ← ตัวแปร environment (ห้าม push ขึ้น git)
└── .env.example               ← ตัวอย่าง .env
```

---

## 🔄 Flow การทำงาน (Google Login)

```
Frontend                          Backend                              Google
   │                                 │                                    │
   │  1. User กดปุ่ม Login           │                                    │
   │─────────────────────────────>   │                                    │
   │  (ส่ง authorization code)       │                                    │
   │                                 │  2. นำ code ไปแลก token            │
   │                                 │──────────────────────────────────> │
   │                                 │  3. ได้ id_token กลับมา            │
   │                                 │ <────────────────────────────────  │
   │                                 │                                    │
   │                                 │  4. verify id_token → ได้ Profile  │
   │                                 │  5. เช็ค DB: มี user หรือยัง?       │
   │                                 │     - ไม่มี → INSERT user ใหม่     │
   │                                 │     - มีแล้ว → UPDATE updated_at   │
   │                                 │  6. สร้าง JWT → set HTTPOnly Cookie│
   │                                 │                                    │
   │  7. ส่ง user data + cookie กลับ │                                    │
   │ <─────────────────────────────  │                                    │
```

---

## 📝 อธิบายแต่ละไฟล์

---

### 1. `configs/db.js` — เชื่อมต่อ Database

```js
const { Pool } = require("pg");
```

- ใช้ `Pool` จากไลบรารี `pg` เพื่อสร้าง **connection pool** ไปยัง PostgreSQL
- Pool จะเปิด connection หลายๆ ตัวรอไว้ ไม่ต้องเปิด-ปิดทุกครั้ง (เร็วกว่า)
- ดึงค่าการเชื่อมต่อจาก `.env` → `DB_USER`, `DB_HOST`, `DB_NAME`, `DB_PASSWORD`, `DB_PORT`
- Export `pool` ออกมาเพื่อให้ไฟล์อื่นใช้ `pool.query()` ได้

---

### 2. `models/User.js` — Model Layer (SQL Queries)

ไฟล์นี้รวม SQL queries ทั้งหมดที่เกี่ยวกับตาราง `users` ไว้ที่เดียว

| ฟังก์ชัน                                              | ทำอะไร                         | SQL                                                        |
| ----------------------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| `findByGoogleId(googleId)`                            | หา user จาก Google ID          | `SELECT * FROM users WHERE google_id = $1`                 |
| `findById(userId)`                                    | หา user จาก user_id            | `SELECT ... FROM users WHERE user_id = $1`                 |
| `createUser(googleId, email, username, profileImage)` | สร้าง user ใหม่                | `INSERT INTO users (...) VALUES (...) RETURNING *`         |
| `updateLastLogin(googleId)`                           | อัปเดตเวลา login ล่าสุด        | `UPDATE users SET updated_at = NOW() WHERE google_id = $1` |
| `updateProfile(userId, data)`                         | แก้ไข username / profile_image | Dynamic `UPDATE` ตามฟิลด์ที่ส่งมา                          |

**หลักการ:** Controller ไม่ต้องรู้ว่า SQL เขียนยังไง แค่เรียก:

```js
const user = await User.findByGoogleId(googleId);
const newUser = await User.createUser(googleId, email, username, profileImage);
```

#### `$1`, `$2` คืออะไร?

เป็น **Parameterized Query** ของ `pg` — ป้องกัน SQL Injection:

```js
// ❌ อันตราย (SQL Injection)
pool.query(`SELECT * FROM users WHERE google_id = '${googleId}'`);

// ✅ ปลอดภัย (Parameterized)
pool.query("SELECT * FROM users WHERE google_id = $1", [googleId]);
```

#### `RETURNING *` คืออะไร?

เป็นคำสั่ง PostgreSQL ที่ทำให้ `INSERT` หรือ `UPDATE` **ส่งข้อมูลที่เพิ่งแก้ไขกลับมา** โดยไม่ต้อง SELECT ซ้ำอีกรอบ

---

### 3. `middlewares/auth.middleware.js` — ตรวจสอบสิทธิ์

มี 2 middleware:

#### `requireAuth` — ตรวจสอบ JWT Token

```
Request เข้ามา
    ↓
อ่าน cookie ชื่อ "jwt"
    ↓
ไม่มี cookie? → 401 Unauthorized
    ↓
jwt.verify() ตรวจ token ด้วย SECRET
    ↓
Token หมดอายุ? → 401 Token expired
Token ผิด?    → 403 Forbidden
    ↓
ผ่าน! → ฝัง req.user = { userId, role } → next()
```

**หลังจากผ่าน middleware นี้แล้ว** controller ที่อยู่ถัดไปจะเข้าถึง `req.user.userId` และ `req.user.role` ได้เลย

#### `requireRole(...allowedRoles)` — ตรวจสอบ Role

```js
// เฉพาะ admin เท่านั้น
router.get("/admin", requireAuth, requireRole("admin"), controller.fn);

// admin หรือ moderator
router.put(
  "/moderate",
  requireAuth,
  requireRole("admin", "moderator"),
  controller.fn,
);
```

- **ต้องใช้หลัง `requireAuth` เสมอ** (เพราะต้องมี `req.user.role` ก่อน)
- ถ้า role ไม่ตรง → 403 Forbidden

#### 3 Roles ในระบบ:

| Role        | สิทธิ์                   |
| ----------- | ------------------------ |
| `member`    | Default สำหรับ user ใหม่ |
| `moderator` | ดูแลเนื้อหา              |
| `admin`     | สิทธิ์สูงสุด             |

---

### 4. `controllers/user.controller.js` — Business Logic

#### `googleLogin` — Login ด้วย Google

1. รับ `code` จาก `req.body` (Frontend ส่ง authorization code มาจาก Google)
2. ใช้ `google-auth-library` นำ `code` ไปแลก `tokens` กับ Google
3. ใช้ `verifyIdToken()` ถอดข้อมูล Profile ออกมา (email, name, picture, google_id)
4. เช็คใน DB → ถ้าไม่มีก็ `INSERT` ใหม่ / ถ้ามีแล้วก็ `UPDATE updated_at`
5. สร้าง JWT ฝัง `userId` + `role` → เซ็ตลง HTTPOnly Cookie

**ทำไมใช้ HTTPOnly Cookie?**

- JavaScript ฝั่ง Frontend **อ่าน cookie นี้ไม่ได้** (`document.cookie` จะไม่เห็น)
- ป้องกัน **XSS Attack** (ถ้า hacker inject script เข้ามา ก็ขโมย token ไม่ได้)
- Browser จะ **แนบ cookie ไปกับทุก request อัตโนมัติ** (ถ้าตั้ง `credentials: true`)

#### `logout` — ออกจากระบบ

```js
res.cookie("jwt", "", { maxAge: 0 });
```

เซ็ต cookie `jwt` ให้เป็นค่าว่าง + หมดอายุทันที → Browser จะลบ cookie นี้ออก

#### `checkAuth` — เช็คว่า Login อยู่มั้ย

- ดึง `userId` จาก `req.user` (ที่ได้จาก `requireAuth` middleware)
- ไป SELECT ข้อมูลจาก DB แล้ว return กลับให้ Frontend

#### `updateProfile` — แก้ไขโปรไฟล์

- รับ `username` และ/หรือ `profile_image` จาก body
- ใช้ `User.updateProfile()` อัปเดตใน DB
- ถ้าไม่ส่งอะไรมาเลย → return "Nothing to update"

---

### 5. `routers/routers.js` — กำหนดเส้นทาง API

| Method | Path                   | Middleware    | Controller      | คำอธิบาย                |
| ------ | ---------------------- | ------------- | --------------- | ----------------------- |
| `POST` | `/api/v1/user/google`  | —             | `googleLogin`   | Login ด้วย Google       |
| `POST` | `/api/v1/user/logout`  | —             | `logout`        | ออกจากระบบ              |
| `GET`  | `/api/v1/user/me`      | `requireAuth` | `checkAuth`     | ดึงข้อมูล user ปัจจุบัน |
| `PUT`  | `/api/v1/user/profile` | `requireAuth` | `updateProfile` | แก้ไขโปรไฟล์            |

**ทำไม `POST /google` และ `POST /logout` ไม่มี `requireAuth`?**

- `/google` → ยังไม่ได้ login ก็ยังไม่มี token
- `/logout` → ลบ cookie ไม่จำเป็นต้องตรวจ token (ลบเลยก็ได้)

---

### 6. `index.js` — Entry Point

```js
require("dotenv").config();    // โหลดตัวแปรจาก .env ก่อนทุกอย่าง
app.use(cors({...}));          // อนุญาต Frontend เข้าถึง API ข้าม origin
app.use(express.json());       // แปลง JSON body → req.body
app.use(cookieParser());       // แปลง Cookie → req.cookies
app.use("/api/v1/user", userRouter);  // ผูก routes ทั้งหมด
```

---

## 🗃️ SQL สำหรับสร้างตาราง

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

| Column          | Type           | คำอธิบาย                                 |
| --------------- | -------------- | ---------------------------------------- |
| `user_id`       | `SERIAL`       | Auto-increment primary key               |
| `google_id`     | `VARCHAR(255)` | Google Account ID (unique)               |
| `email`         | `VARCHAR(255)` | อีเมล Google (unique)                    |
| `username`      | `VARCHAR(255)` | ชื่อที่แสดง                              |
| `profile_image` | `TEXT`         | URL รูปโปรไฟล์จาก Google                 |
| `role`          | `VARCHAR(50)`  | สิทธิ์: `member` / `moderator` / `admin` |
| `created_at`    | `TIMESTAMP`    | วันที่สร้าง account                      |
| `updated_at`    | `TIMESTAMP`    | วันที่ login ล่าสุด                      |

---

## ⚙️ ตัวแปร Environment (.env)

```env
PORT=5000
BASE_URL=http://localhost:5173
SECRET=your_jwt_secret_here
NODE_ENV=development

# PostgreSQL
DB_USER=postgres
DB_HOST=localhost
DB_NAME=share_ed
DB_PASSWORD=your_password
DB_PORT=5432

# Google OAuth2
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5173
```

---

## 🚀 วิธีรัน

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. สร้างไฟล์ .env (copy จาก .env.example แล้วใส่ค่าจริง)

# 3. สร้างตาราง users ใน PostgreSQL

# 4. รัน server
npm start
```

---

## 📦 Dependencies ที่ใช้

| Package               | ทำอะไร                                               |
| --------------------- | ---------------------------------------------------- |
| `express`             | Web framework                                        |
| `pg`                  | PostgreSQL client (raw query)                        |
| `jsonwebtoken`        | สร้าง/ตรวจสอบ JWT token                              |
| `google-auth-library` | แลก code กับ Google + verify id_token                |
| `cookie-parser`       | อ่าน cookie จาก request                              |
| `cors`                | อนุญาต cross-origin requests                         |
| `dotenv`              | โหลดตัวแปรจาก .env                                   |
| `socket.io`           | Real-time communication (ยังไม่ได้ใช้ — comment ไว้) |

---

## 📖 แหล่งเรียนรู้ (References)

### Node.js + Express

| หัวข้อ                    | ลิงก์                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| Express.js Official Docs  | https://expressjs.com/en/guide/routing.html                               |
| Express Middleware อธิบาย | https://expressjs.com/en/guide/using-middleware.html                      |
| MVC Pattern ใน Node.js    | https://developer.mozilla.org/en-US/docs/Learn/Server-side/Express_Nodejs |

### PostgreSQL + pg

| หัวข้อ                           | ลิงก์                                                          |
| -------------------------------- | -------------------------------------------------------------- |
| node-postgres (pg) Official Docs | https://node-postgres.com/                                     |
| pg Pool & Queries                | https://node-postgres.com/features/pooling                     |
| Parameterized Queries ($1, $2)   | https://node-postgres.com/features/queries#parameterized-query |
| PostgreSQL Tutorial (ภาษาไทย)    | https://www.postgresqltutorial.com/                            |

### JWT (JSON Web Token)

| หัวข้อ                          | ลิงก์                                      |
| ------------------------------- | ------------------------------------------ |
| JWT คืออะไร (อธิบายแบบเห็นภาพ)  | https://jwt.io/introduction                |
| jsonwebtoken npm docs           | https://www.npmjs.com/package/jsonwebtoken |
| HTTPOnly Cookie vs localStorage | https://owasp.org/www-community/HttpOnly   |

### Google OAuth2

| หัวข้อ                       | ลิงก์                                                              |
| ---------------------------- | ------------------------------------------------------------------ |
| Google OAuth2 Overview       | https://developers.google.com/identity/protocols/oauth2            |
| google-auth-library Node.js  | https://github.com/googleapis/google-auth-library-nodejs           |
| ตั้งค่า Google Cloud Console | https://console.cloud.google.com/apis/credentials                  |
| OAuth2 Flow อธิบายทีละขั้น   | https://developers.google.com/identity/protocols/oauth2/web-server |

### วิดีโอแนะนำ (YouTube)

| หัวข้อ                        | ช่อง                                              |
| ----------------------------- | ------------------------------------------------- |
| Node.js REST API + PostgreSQL | ค้นหา: `"Node.js PostgreSQL REST API tutorial"`   |
| Google OAuth2 + Node.js       | ค้นหา: `"Google OAuth2 Node.js Express tutorial"` |
| JWT Authentication Explained  | ค้นหา: `"JWT authentication Node.js Express"`     |
| MVC Pattern Node.js           | ค้นหา: `"MVC pattern Node.js Express"`            |

---

## 🧪 วิธีเทสต์ API

### เครื่องมือที่แนะนำ

- **Postman** → https://www.postman.com/downloads/
- **Thunder Client** → Extension ใน VS Code (ใช้งานง่ายกว่า Postman)
- **curl** → ใช้ใน Terminal ได้เลย

### ก่อนเทสต์ — ต้องเตรียมอะไรบ้าง

1. **PostgreSQL** ต้องรันอยู่ + สร้างตาราง `users` แล้ว
2. **`.env`** ต้องตั้งค่าถูกต้อง (DB credentials + Google OAuth2 keys + SECRET)
3. **เปิด server** ด้วย `npm start` → ต้องเห็น `Server is running on http://localhost:5000`

---

### 🔵 Test 1: Google Login (`POST /api/v1/user/google`)

> ⚠️ API นี้ต้องมี **authorization code จริง** จาก Google (ไม่สามารถเทสต์ด้วย Postman โดยตรง)

**วิธีได้ authorization code:**

1. เปิด Frontend (React) ที่มีปุ่ม Google Login
2. กดปุ่ม Login → Google จะ redirect กลับมาพร้อม `code` ใน URL
3. Frontend จะส่ง `code` นี้ไปที่ Backend อัตโนมัติ

**ดูผลลัพธ์:**

- เช็คใน Terminal ของ server → ถ้าเห็น Error ก็ดู error message
- เช็คใน Database → `SELECT * FROM users;` ดูว่ามี user ใหม่มั้ย
- เช็คใน Browser DevTools → tab Application → Cookies → ต้องเห็น cookie ชื่อ `jwt`

**ถ้าสำเร็จ จะได้ response:**

```json
{
  "message": "Google Login Successfully",
  "user": {
    "user_id": 1,
    "email": "example@gmail.com",
    "username": "John Doe",
    "profile_image": "https://lh3.googleusercontent.com/...",
    "role": "member"
  }
}
```

---

### 🟢 Test 2: Check Auth (`GET /api/v1/user/me`)

**ใน Postman / Thunder Client:**

```
Method: GET
URL:    http://localhost:5000/api/v1/user/me
```

**ตั้งค่า Cookie (สำคัญ!):**

วิธีที่ 1 — ใช้ Postman:

- Tab `Cookies` → กด `Add Cookie` → ใส่ domain `localhost`
- เพิ่ม cookie: `jwt=<token ที่ได้จาก login>`

วิธีที่ 2 — ใช้ curl:

```bash
curl -X GET http://localhost:5000/api/v1/user/me \
  --cookie "jwt=eyJhbGciOiJIUzI1NiIs..."
```

**ถ้าไม่มี cookie → จะได้:**

```json
{ "message": "Unauthorized - No Token provided" }
```

**ถ้ามี cookie ถูกต้อง → จะได้:**

```json
{
  "user_id": 1,
  "google_id": "1234567890",
  "email": "example@gmail.com",
  "username": "John Doe",
  "profile_image": "https://...",
  "role": "member",
  "created_at": "2026-03-01T...",
  "updated_at": "2026-03-01T..."
}
```

---

### 🟡 Test 3: Update Profile (`PUT /api/v1/user/profile`)

**ใน Postman / Thunder Client:**

```
Method:  PUT
URL:     http://localhost:5000/api/v1/user/profile
Headers: Content-Type: application/json
Cookie:  jwt=<token>
Body (JSON):
{
  "username": "New Name"
}
```

**curl:**

```bash
curl -X PUT http://localhost:5000/api/v1/user/profile \
  --cookie "jwt=eyJhbGciOiJIUzI1NiIs..." \
  -H "Content-Type: application/json" \
  -d '{"username": "New Name"}'
```

**ทดสอบแต่ละกรณี:**

| ส่งอะไร                                   | คาดว่าจะได้                |
| ----------------------------------------- | -------------------------- |
| `{"username": "New Name"}`                | อัปเดต username อย่างเดียว |
| `{"profile_image": "https://..."}`        | อัปเดตรูปอย่างเดียว        |
| `{"username": "A", "profile_image": "B"}` | อัปเดตทั้งสอง              |
| `{}` (ไม่ส่งอะไร)                         | `"Nothing to update"`      |

---

### 🔴 Test 4: Logout (`POST /api/v1/user/logout`)

```
Method: POST
URL:    http://localhost:5000/api/v1/user/logout
```

**curl:**

```bash
curl -X POST http://localhost:5000/api/v1/user/logout
```

**ถ้าสำเร็จ:**

```json
{ "message": "Logout successfully" }
```

**ทดสอบต่อ:** หลัง logout แล้วลองเรียก `GET /me` อีกครั้ง → ต้องได้ 401

---

### 🧪 เทสต์แบบ End-to-End (ครบ flow)

```
ลำดับการเทสต์:

1. POST /api/v1/user/google   → Login (ผ่าน Frontend)
                                → ✅ ได้ cookie jwt

2. GET  /api/v1/user/me        → เช็ค user ปัจจุบัน
                                → ✅ ได้ข้อมูล user กลับมา

3. PUT  /api/v1/user/profile   → แก้ไขชื่อ
                                → ✅ username เปลี่ยน

4. GET  /api/v1/user/me        → เช็คอีกครั้ง
                                → ✅ ชื่อเปลี่ยนจริง

5. POST /api/v1/user/logout    → ออกจากระบบ
                                → ✅ cookie ถูกลบ

6. GET  /api/v1/user/me        → เช็คหลัง logout
                                → ❌ 401 Unauthorized (ถูกต้อง!)
```

---

### 🛠️ เทสต์ว่า Database เชื่อมต่อได้มั้ย

ถ้าอยากเช็คว่า PostgreSQL เชื่อมต่อได้ก่อน ให้รัน:

```bash
node -e "const pool = require('./configs/db'); pool.query('SELECT NOW()').then(r => { console.log('DB OK:', r.rows[0]); pool.end(); }).catch(e => console.error('DB Error:', e.message));"
```

**ถ้าสำเร็จ:**

```
DB OK: { now: 2026-03-01T12:00:00.000Z }
```

**ถ้าล้มเหลว:**

```
DB Error: password authentication failed for user "postgres"
→ เช็คค่า DB_PASSWORD ใน .env

DB Error: database "share_ed" does not exist
→ สร้าง database ก่อน: CREATE DATABASE share_ed;

DB Error: connect ECONNREFUSED 127.0.0.1:5432
→ PostgreSQL ยังไม่ได้เปิด
```
