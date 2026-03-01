# 🛡️ ระบบ Role-Based: Member / Moderator / Admin

คู่มืออธิบายว่าต้องทำอะไรบ้าง ถ้าจะสร้างระบบ Report โพสต์ตาม Role

---

## 📋 สรุปสิทธิ์แต่ละ Role

| สิทธิ์                            | Member | Moderator | Admin |
| --------------------------------- | :----: | :-------: | :---: |
| ดูโพสต์ผู้อื่น                    |   ✅   |    ✅     |  ✅   |
| สร้างโพสต์                        |   ✅   |    ✅     |  ✅   |
| รีพอร์ตโพสต์ผู้อื่น               |   ✅   |    ✅     |  ✅   |
| ดูโพสต์ที่ถูกรายงาน (≥10 reports) |   ❌   |    ✅     |  ✅   |
| คืนโพสต์ / ลบโพสต์                |   ❌   |    ✅     |  ✅   |
| จัดการ Role ของ user              |   ❌   |    ❌     |  ✅   |
| ดูภาพรวม user ทั้งหมด             |   ❌   |    ❌     |  ✅   |

---

## 🗃️ ตารางที่ต้องสร้างเพิ่ม

### ตาราง `posts` — เก็บโพสต์

```sql
CREATE TABLE posts (
  post_id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'active',     -- 'active', 'under_review', 'removed'
  report_count INTEGER DEFAULT 0,           -- นับจำนวน report
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

| Column         | คำอธิบาย                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| `status`       | `active` = โพสต์ปกติ, `under_review` = ถูกรายงานครบ 10 ครั้ง รอ moderator ตรวจ, `removed` = ถูกลบแล้ว |
| `report_count` | นับจำนวนคนที่ report โพสต์นี้                                                                         |

### ตาราง `reports` — เก็บการรายงาน

```sql
CREATE TABLE reports (
  report_id SERIAL PRIMARY KEY,
  post_id INTEGER REFERENCES posts(post_id) ON DELETE CASCADE,
  reporter_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
  reason TEXT,                               -- เหตุผลที่ report
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, reporter_id)               -- 1 คน report โพสต์เดียวกันได้ 1 ครั้ง
);
```

> `UNIQUE(post_id, reporter_id)` ป้องกันไม่ให้คนเดียวกัน report โพสต์ซ้ำ

---

## 🔄 Flow การทำงาน

### Member รีพอร์ตโพสต์

```
Member กด Report โพสต์
       ↓
Backend: INSERT ลงตาราง reports
       ↓
Backend: UPDATE posts SET report_count = report_count + 1
       ↓
report_count ครบ 10? ──→ ไม่ครบ → จบ
       ↓ ครบ
UPDATE posts SET status = 'under_review'
       ↓
โพสต์นี้จะขึ้นใน "โพสต์ที่ถูกรายงาน" ของ Moderator
```

### Moderator ตรวจสอบโพสต์

```
Moderator เปิดหน้า "โพสต์ที่ถูกรายงาน"
       ↓
Backend: SELECT * FROM posts WHERE status = 'under_review'
       ↓
Moderator ตัดสินใจ:
  ├── "คืนโพสต์" → UPDATE posts SET status = 'active', report_count = 0
  │                 DELETE FROM reports WHERE post_id = ?
  │                 (คืนโพสต์ + ลบ report ทั้งหมดของโพสต์นี้)
  │
  └── "ลบโพสต์"  → UPDATE posts SET status = 'removed'
                    (เก็บ report ไว้เป็นหลักฐาน)
```

### Admin จัดการ Role

```
Admin เปิดหน้า "จัดการ user"
       ↓
Backend: SELECT user_id, username, email, role FROM users
       ↓
Admin เปลี่ยน role ของ user คนไหนก็ได้:
  → UPDATE users SET role = 'moderator' WHERE user_id = ?
  → UPDATE users SET role = 'admin' WHERE user_id = ?
```

---

## 📁 ไฟล์ที่ต้องสร้างเพิ่ม (MVC)

```
share-ed-backend/
├── models/
│   ├── User.js              ← (มีแล้ว)
│   ├── Post.js              ← [ใหม่] SQL queries ของ posts
│   └── Report.js            ← [ใหม่] SQL queries ของ reports
├── controllers/
│   ├── user.controller.js   ← (มีแล้ว) + เพิ่ม getAllUsers, changeRole
│   ├── post.controller.js   ← [ใหม่] CRUD โพสต์
│   └── report.controller.js ← [ใหม่] report + moderator actions
├── routers/
│   ├── routers.js           ← (มีแล้ว) auth routes
│   ├── postRoute.js         ← [ใหม่] post routes
│   └── adminRoute.js        ← [ใหม่] admin routes
└── index.js                 ← เพิ่ม route ใหม่
```

---

## 🛣️ API Routes ที่ต้องเพิ่ม

### Post Routes (`/api/v1/posts`)

| Method | Path          | Middleware    | คำอธิบาย                                 |
| ------ | ------------- | ------------- | ---------------------------------------- |
| `GET`  | `/`           | `requireAuth` | ดูโพสต์ทั้งหมด (เฉพาะ status = 'active') |
| `GET`  | `/:id`        | `requireAuth` | ดูโพสต์เดียว                             |
| `POST` | `/`           | `requireAuth` | สร้างโพสต์ใหม่                           |
| `POST` | `/:id/report` | `requireAuth` | รีพอร์ตโพสต์ (Member ขึ้นไป)             |

### Moderator Routes (`/api/v1/moderate`)

| Method   | Path                 | Middleware                                         | คำอธิบาย                 |
| -------- | -------------------- | -------------------------------------------------- | ------------------------ |
| `GET`    | `/reported-posts`    | `requireAuth` + `requireRole("admin","moderator")` | ดูโพสต์ที่ report ครบ 10 |
| `PUT`    | `/posts/:id/restore` | `requireAuth` + `requireRole("admin","moderator")` | คืนโพสต์                 |
| `DELETE` | `/posts/:id`         | `requireAuth` + `requireRole("admin","moderator")` | ลบโพสต์                  |

### Admin Routes (`/api/v1/admin`)

| Method | Path              | Middleware                             | คำอธิบาย              |
| ------ | ----------------- | -------------------------------------- | --------------------- |
| `GET`  | `/users`          | `requireAuth` + `requireRole("admin")` | ดู user ทั้งหมด       |
| `PUT`  | `/users/:id/role` | `requireAuth` + `requireRole("admin")` | เปลี่ยน role ของ user |

---

## 💡 ตัวอย่างโค้ดคร่าวๆ

### models/Post.js (ตัวอย่าง)

```js
const pool = require("../configs/db");

// ดูโพสต์ทั้งหมด (เฉพาะ active)
exports.findAllActive = async () => {
  const result = await pool.query(
    `SELECT p.*, u.username, u.profile_image 
     FROM posts p 
     JOIN users u ON p.user_id = u.user_id 
     WHERE p.status = 'active' 
     ORDER BY p.created_at DESC`,
  );
  return result.rows;
};

// เพิ่ม report_count + เปลี่ยน status ถ้าครบ 10
exports.incrementReportCount = async (postId) => {
  const result = await pool.query(
    `UPDATE posts 
     SET report_count = report_count + 1,
         status = CASE WHEN report_count + 1 >= 10 THEN 'under_review' ELSE status END
     WHERE post_id = $1
     RETURNING *`,
    [postId],
  );
  return result.rows[0];
};
```

### models/Report.js (ตัวอย่าง)

```js
const pool = require("../configs/db");

// สร้าง report (ถ้ายังไม่เคย report โพสต์นี้)
exports.createReport = async (postId, reporterId, reason) => {
  const result = await pool.query(
    `INSERT INTO reports (post_id, reporter_id, reason)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [postId, reporterId, reason],
  );
  return result.rows[0];
};
```

### routers ตัวอย่าง

```js
// routers/postRoute.js
const { requireAuth } = require("../middlewares/auth.middleware");
router.post("/:id/report", requireAuth, reportController.reportPost);

// routers/adminRoute.js
const { requireAuth, requireRole } = require("../middlewares/auth.middleware");
router.get(
  "/users",
  requireAuth,
  requireRole("admin"),
  adminController.getAllUsers,
);
router.put(
  "/users/:id/role",
  requireAuth,
  requireRole("admin"),
  adminController.changeRole,
);
```

### เพิ่มใน index.js

```js
const postRouter = require("./routers/postRoute");
const adminRouter = require("./routers/adminRoute");

app.use("/api/v1/posts", postRouter);
app.use("/api/v1/admin", adminRouter);
```

---

## 📊 สรุปภาพรวม

```
┌──────────────────────────────────────────────┐
│                    Admin                      │
│  - ดู user ทั้งหมด                            │
│  - เปลี่ยน role (member ↔ moderator ↔ admin)   │
│  - ทำทุกอย่างที่ moderator ทำได้               │
├──────────────────────────────────────────────┤
│                  Moderator                    │
│  - ดูโพสต์ที่ถูก report ครบ 10                 │
│  - คืนโพสต์ (restore)                         │
│  - ลบโพสต์ (remove)                           │
│  - ทำทุกอย่างที่ member ทำได้                  │
├──────────────────────────────────────────────┤
│                   Member                      │
│  - ดูโพสต์                                    │
│  - สร้างโพสต์                                 │
│  - รีพอร์ตโพสต์ผู้อื่น (1 คน / 1 โพสต์)       │
└──────────────────────────────────────────────┘
```
