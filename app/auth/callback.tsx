import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import apiClient from "@/src/api/client";
import { useAuthStore } from "@/src/stores";
import { colors } from "@/src/theme";
import type { AuthUser } from "@/src/stores/auth.store";

// Báo WebBrowser đóng Chrome Custom Tabs trên Android,
// cho phép openAuthSessionAsync trong useLogin resolve.
WebBrowser.maybeCompleteAuthSession();

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams();
  const setUser = useAuthStore((s) => s.setUser);
  const user = useAuthStore((s) => s.user);
  const handled = useRef(false);

  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      console.log("[AuthCallback] Raw initial URL:", url);
    });
    console.log("[AuthCallback] Params received:", JSON.stringify(params));
  }, []);

  // Khi user được set (bởi setUser bên dưới), navigate về home.
  useEffect(() => {
    if (user) {
      console.log("[AuthCallback] User is set, navigating to home:", JSON.stringify(user));
      router.replace("/(app)/(tabs)");
    }
  }, [user]);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const error = params.error as string | undefined;
    if (error) {
      console.log("[AuthCallback] Error param found, redirecting to login:", error);
      router.replace("/(auth)/login");
      return;
    }

    const handoffToken = params.handoffToken as string | undefined;
    if (!handoffToken) {
      console.log("[AuthCallback] No handoff token, redirecting to login");
      router.replace("/(auth)/login");
      return;
    }

    // Đổi handoff token lấy session cookie qua OkHttp — backend sẽ set Set-Cookie
    console.log("[AuthCallback] Exchanging handoff token ...");
    apiClient
      .post<AuthUser>(`/auth/handoff?token=${encodeURIComponent(handoffToken)}`)
      .then(async ({ data, status }) => {
        console.log("[AuthCallback] /auth/handoff SUCCESS status:", status);
        console.log("[AuthCallback] /auth/handoff user data:", JSON.stringify(data));

        // Verify cookie đã được persist vào cookie jar trước khi navigate.
        // Trên Android, Set-Cookie từ response đôi khi chưa sẵn sàng ngay lập tức.
        // Thử lại tối đa 3 lần với 300ms gap; nếu vẫn fail thì navigate bình thường
        // (interceptor sẽ bắt 401 từ screen sau).
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            await new Promise<void>((res) => setTimeout(res, 300 * attempt));
            await apiClient.get("/auth/heartbeat", { skipAuthRedirect: true });
            console.log(`[AuthCallback] Cookie verified on attempt ${attempt}`);
            break;
          } catch {
            console.warn(`[AuthCallback] Cookie verify attempt ${attempt} failed`);
          }
        }

        setUser(data);
      })
      .catch((err) => {
        const status = err?.response?.status;
        const body = err?.response?.data;
        console.error("[AuthCallback] /auth/handoff FAILED — status:", status);
        console.error("[AuthCallback] /auth/handoff error body:", JSON.stringify(body));
        router.replace("/(auth)/login");
      });
  }, []);

  return (
    <View style={s.root}>
      <ActivityIndicator color={colors.textInverse} size="large" />
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
