import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// Gắn token vào mỗi request — import store lazily để tránh circular dependency
apiClient.interceptors.request.use((config) => {
  const { useAuthStore } = require("@/src/stores/auth.store");
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Tự logout khi nhận 401
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const { useAuthStore } = require("@/src/stores/auth.store");
      useAuthStore.getState().logout();
    }
    return Promise.reject(err);
  }
);

export default apiClient;
