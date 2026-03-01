const pool = require("../configs/db");

// ค้นหา User จาก google_id
exports.findByGoogleId = async (googleId) => {
  const result = await pool.query(
    "SELECT * FROM users WHERE google_id = $1",
    [googleId]
  );
  return result.rows[0] || null;
};

// ค้นหา User จาก user_id
exports.findById = async (userId) => {
  const result = await pool.query(
    "SELECT user_id, google_id, email, username, profile_image, role, created_at, updated_at FROM users WHERE user_id = $1",
    [userId]
  );
  return result.rows[0] || null;
};

// สร้าง User ใหม่ (Google Login ครั้งแรก)
exports.createUser = async (googleId, email, username, profileImage) => {
  const result = await pool.query(
    `INSERT INTO users (google_id, email, username, profile_image, role)
     VALUES ($1, $2, $3, $4, 'member')
     RETURNING *`,
    [googleId, email, username, profileImage]
  );
  return result.rows[0];
};

// อัปเดต updated_at เมื่อ Login ซ้ำ
exports.updateLastLogin = async (googleId) => {
  const result = await pool.query(
    `UPDATE users SET updated_at = NOW()
     WHERE google_id = $1 RETURNING *`,
    [googleId]
  );
  return result.rows[0];
};

// อัปเดต Profile (username, profile_image)
exports.updateProfile = async (userId, data) => {
  const fields = [];
  const values = [];
  let paramIndex = 1;

  if (data.username !== undefined) {
    fields.push(`username = $${paramIndex++}`);
    values.push(data.username);
  }

  if (data.profile_image !== undefined) {
    fields.push(`profile_image = $${paramIndex++}`);
    values.push(data.profile_image);
  }

  if (fields.length === 0) return null;

  // เพิ่ม updated_at
  fields.push(`updated_at = NOW()`);

  // เพิ่ม userId เป็น parameter สุดท้าย
  values.push(userId);

  const query = `
    UPDATE users
    SET ${fields.join(", ")}
    WHERE user_id = $${paramIndex}
    RETURNING *
  `;

  const result = await pool.query(query, values);
  return result.rows[0] || null;
};
