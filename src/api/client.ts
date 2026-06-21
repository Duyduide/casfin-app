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

// Gắn sessionId vào header X-Session-Id ở mọi request — backend nạp session từ
// header này thay vì cookie jar (RN Android không gửi cookie ổn định).
// require() lazily để tránh circular dependency với store.
apiClient.interceptors.request.use((config) => {
  const { useAuthStore } = require("@/src/stores/auth.store");
  const sessionId = useAuthStore.getState().sessionId as string | null;
  if (sessionId) config.headers.set("X-Session-Id", sessionId);
  return config;
});

// Tự logout khi nhận 401 — import store lazily để tránh circular dependency
// Skip logout nếu caller đánh dấu skipAuthRedirect (dùng cho bank connection callback)
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.skipAuthRedirect) {
      console.warn(
        "[apiClient] 401 on",
        err.config?.method?.toUpperCase(),
        err.config?.url,
        "— logging out"
      );
      const { useAuthStore } = require("@/src/stores/auth.store");
      useAuthStore.getState().logout();
    }
    return Promise.reject(err);
  }
);

export default apiClient;
