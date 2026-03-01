import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // ส่ง cookie ไปกับทุก request อัตโนมัติ
});

export default api;