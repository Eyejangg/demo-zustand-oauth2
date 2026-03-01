import api from "./api";

// Google Login — ส่ง authorization code ไป Backend
const googleLogin = async (code) => {
  const res = await api.post("/user/google", { code });
  return res.data;
};

// Logout
const logout = async () => {
  const res = await api.post("/user/logout");
  return res.data;
};

// Check Auth — ดึงข้อมูล user ปัจจุบัน
const checkAuth = async () => {
  const res = await api.get("/user/me");
  return res.data;
};

// Update Profile
const updateProfile = async (data) => {
  const res = await api.put("/user/profile", data);
  return res.data;
};

const AuthService = {
  googleLogin,
  logout,
  checkAuth,
  updateProfile,
};

export default AuthService;
