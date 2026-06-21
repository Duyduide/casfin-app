import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { useAuthStore } from "@/src/stores";
import type { AuthUser } from "@/src/stores/auth.store";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export class SsoError extends Error {
  constructor(public readonly code: string) {
    super(`SSO error: ${code}`);
  }
}

type HandoffResult = { user: AuthUser; sessionId: string };

export function useLogin() {
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: async (): Promise<HandoffResult | null> => {
      const redirectUri = Linking.createURL("auth/callback");

      const loginUrl = new URL(`${API_URL}/api/auth/login`);
      loginUrl.searchParams.set("redirectUri", redirectUri);

      console.log("[useLogin] redirectUri:", redirectUri);
      console.log("[useLogin] loginUrl:", loginUrl.toString());

      const result = await WebBrowser.openAuthSessionAsync(
        loginUrl.toString(),
        redirectUri
      );

      console.log("[useLogin] WebBrowser result type:", result.type);
      if (result.type === "success") {
        console.log("[useLogin] WebBrowser result url:", result.url);
      }

      if (result.type === "cancel" || result.type === "dismiss") {
        throw new SsoError("cancelled");
      }

      if (result.type !== "success") {
        throw new SsoError("unknown");
      }

      // Kiểm tra lỗi trong redirect URL từ backend
      const parsedUrl = Linking.parse(result.url);
      const errorCode = parsedUrl.queryParams?.error as string | undefined;
      console.log("[useLogin] Parsed redirect URL params:", JSON.stringify(parsedUrl.queryParams));
      if (errorCode) throw new SsoError(errorCode);

      // Android: deep link đã navigate app tới app/auth/callback.tsx.
      // Callback screen tự gọi /auth/handoff và navigate — mutation không làm gì thêm.
      if (Platform.OS === "android") {
        console.log("[useLogin] Android path — leaving handoff to callback screen");
        return null;
      }

      // iOS: SFAuthenticationSession đóng browser mà không navigate.
      // Mutation chịu trách nhiệm đổi handoff token và navigate.
      const handoffToken = parsedUrl.queryParams?.handoffToken as string | undefined;
      if (!handoffToken) throw new SsoError("missing_handoff_token");

      console.log("[useLogin] iOS path — exchanging handoff token");
      const { data } = await apiClient.post<HandoffResult>(
        `/auth/handoff?token=${encodeURIComponent(handoffToken)}`
      );
      console.log("[useLogin] iOS /auth/handoff result:", JSON.stringify(data.user));
      return data;
    },
    onSuccess: (result) => {
      // null = Android path, callback screen tự xử lý
      if (!result) return;
      // iOS: set user + sessionId — (auth)/_layout.tsx guard tự redirect về home
      setAuth(result.user, result.sessionId);
    },
  });
}

export function useLogout() {
  const logout = useAuthStore((state) => state.logout);

  return useMutation({
    mutationFn: () => apiClient.get("/auth/logout"),
    onSettled: () => {
      logout();
      router.replace("/(auth)/login");
    },
  });
}
