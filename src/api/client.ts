import axios from "axios";
import type { InternalAxiosRequestConfig } from "axios";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    skipAuthRedirect?: boolean;
  }
}

const apiClient = axios.create({
  baseURL: `${process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000"}/api`,
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// Tự logout khi nhận 401 — import store lazily để tránh circular dependency
// Skip logout nếu caller đánh dấu skipAuthRedirect (dùng cho bank connection callback)
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.skipAuthRedirect) {
      const { useAuthStore } = require("@/src/stores/auth.store");
      useAuthStore.getState().logout();
    }
    return Promise.reject(err);
  }
);

export default apiClient;
