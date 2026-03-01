const jwt = require("jsonwebtoken");
const User = require("../models/User");
require("dotenv").config();

// jwt อยู่ใน cookies
exports.protectedRoute = async (req, res, next) => {
  try {
    const token = req.cookies.jwt;
    if (!token) {
      return res
        .status(401)
        .json({ message: "Unauthorized - No Token provided" });
    }

    const decoded = jwt.verify(token, process.env.SECRET);
    if (!decoded) {
      return res
        .status(401)
        .json({ message: "Unauthorized - Invalid Token" });
    }

    // ดึงข้อมูล User จาก DB ผ่าน Model (MVC)
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(404).json({ message: "User Not Found" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Error in protectedRoute middleware:", error.message);
    res
      .status(500)
      .json({ message: "Internal Server Error while Checking Token" });
  }
};

// Middleware ตรวจสอบ Role (Admin, Moderator, Member)
// ใช้แบบ requireRole("admin") หรือ requireRole("admin", "moderator")
exports.requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res
        .status(401)
        .json({ message: "Unauthorized - No user data" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "Forbidden - You do not have permission to access this resource" });
    }

    next();
  };
};
