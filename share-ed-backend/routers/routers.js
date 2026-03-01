const express = require("express");
const router = express.Router();
const userController = require("../controllers/user.controller");
const { protectedRoute, requireRole } = require("../middlewares/auth.middleware");

// POST /api/v1/user/google -> Google Login
router.post("/google", userController.googleLogin);

// POST /api/v1/user/logout -> Logout
router.post("/logout", userController.logout);

// GET /api/v1/user/me -> Check Auth (ต้องมี JWT Cookie)
router.get("/me", protectedRoute, userController.checkAuth);

// PUT /api/v1/user/profile -> Update Profile (ต้องมี JWT Cookie)
router.put("/profile", protectedRoute, userController.updateProfile);

// ตัวอย่างการใช้ requireRole:
// router.get("/admin/dashboard", protectedRoute, requireRole("admin"), adminController.dashboard);
// router.put("/moderate", protectedRoute, requireRole("admin", "moderator"), moderateController.action);

module.exports = router;
