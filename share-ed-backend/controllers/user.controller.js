const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
require("dotenv").config();

const secret = process.env.SECRET;
const client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// ==============================
// Google Login
// ==============================
exports.googleLogin = async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res
        .status(400)
        .json({ message: "Authorization code is required" });
    }

    // 1) นำ code ไปแลก tokens กับ Google
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    // 2) ดึงข้อมูล Profile จาก id_token
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const googleId = payload.sub;
    const email = payload.email;
    const username = payload.name;
    const profileImage = payload.picture;
    

    // 3) เช็คว่ามี User อยู่แล้วหรือไม่
    const existingUser = await User.findByGoogleId(googleId);
    let user;

    if (!existingUser) {
      // ไม่มี User → สร้างใหม่
      user = await User.createUser(googleId, email, username, profileImage);
    } else {
      // มี User อยู่แล้ว → อัปเดต updated_at
      user = await User.updateLastLogin(googleId);
    }

    // 4) สร้าง JWT (ฝัง userId และ role)
    const token = jwt.sign(
      { userId: user.user_id, role: user.role },
      secret,
      { expiresIn: "1d" }
    );

    // 5) เซ็ต HTTPOnly Cookie
    res.cookie("jwt", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000, // 1 วัน
    });

    res.status(200).json({
      message: "Google Login Successfully",
      user: {
        user_id: user.user_id,
        email: user.email,
        username: user.username,
        profile_image: user.profile_image,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Error in googleLogin:", error.message);
    res
      .status(500)
      .json({ message: "Internal Server Error while Google Login" });
  }
};

// ==============================
// Logout
// ==============================
exports.logout = async (req, res) => {
  try {
    res.cookie("jwt", "", { maxAge: 0 });
    res.status(200).json({ message: "Logout successfully" });
  } catch (error) {
    console.error("Error in logout:", error.message);
    res
      .status(500)
      .json({ message: "Internal Server Error while logging out" });
  }
};

// ==============================
// Check Auth (ดึงข้อมูล User ปัจจุบัน)
// ==============================
exports.checkAuth = async (req, res) => {
  try {
    // req.user มีข้อมูล user ทั้งก้อนจาก middleware แล้ว
    res.status(200).json(req.user);
  } catch (error) {
    console.error("Error in checkAuth:", error.message);
    res.status(500).json({
      message: "Internal Server Error while checking authentication",
    });
  }
};

// ==============================
// Update Profile
// ==============================
exports.updateProfile = async (req, res) => {
  try {
    const { username, profile_image } = req.body;
    const userId = req.user.user_id;

    const updatedUser = await User.updateProfile(userId, { username, profile_image });

    if (!updatedUser) {
      return res.status(200).json({ message: "Nothing to update" });
    }

    res.status(200).json({
      message: "User Profile Updated Successfully!",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error in updateProfile:", error.message);
    res.status(500).json({
      message: "Internal Server Error While Updating User Profile",
    });
  }
};
