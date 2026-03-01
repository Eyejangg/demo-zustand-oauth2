import { create } from "zustand";
import AuthService from "../services/auth.service";

const useAuthStore = create((set) => ({
  user: null,
  isLoading: false,
  isCheckingAuth: true,

  // Google Login
  googleLogin: async (code) => {
    set({ isLoading: true });
    try {
      const data = await AuthService.googleLogin(code);
      set({ user: data.user, isLoading: false });
      return data;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  // Logout
  logout: async () => {
    try {
      await AuthService.logout();
      set({ user: null });
    } catch (error) {
      console.error("Logout error:", error);
    }
  },

  // Check Auth (ตรวจสอบว่า login อยู่มั้ย — เรียกตอนเปิดเว็บ)
  checkAuth: async () => {
    set({ isCheckingAuth: true });
    try {
      const user = await AuthService.checkAuth();
      set({ user, isCheckingAuth: false });
    } catch (error) {
      set({ user: null, isCheckingAuth: false });
    }
  },

  // Update Profile
  updateProfile: async (data) => {
    const result = await AuthService.updateProfile(data);
    set({ user: result.user });
    return result;
  },
}));

export default useAuthStore;
