import { useEffect } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Toaster } from "react-hot-toast";
import useAuthStore from "./store/useAuthStore";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";

function App() {
  const { user, isCheckingAuth, checkAuth } = useAuthStore();

  // ตรวจสอบว่า login อยู่มั้ย ทุกครั้งที่เปิดเว็บ
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // กำลังเช็ค auth อยู่
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-200">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <Toaster position="top-center" />
      {user ? <HomePage /> : <LoginPage />}
    </GoogleOAuthProvider>
  );
}

export default App;
