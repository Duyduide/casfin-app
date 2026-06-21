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
  const setAuth = useAuthStore((s) => s.setAuth);
  const user = useAuthStore((s) => s.user);
  const handled = useRef(false);

  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      console.log("[AuthCallback] Raw initial URL:", url);
    });
    console.log("[AuthCallback] Params received:", JSON.stringify(params));
  }, []);

  // Khi user được set (bởi setAuth bên dưới), navigate về home.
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

    // Đổi handoff token lấy { user, sessionId }. Lưu sessionId vào store →
    // interceptor sẽ gắn header X-Session-Id vào mọi request sau đó.
    console.log("[AuthCallback] Exchanging handoff token ...");
    apiClient
      .post<{ user: AuthUser; sessionId: string }>(
        `/auth/handoff?token=${encodeURIComponent(handoffToken)}`
      )
      .then(({ data, status }) => {
        console.log("[AuthCallback] /auth/handoff SUCCESS status:", status);
        console.log("[AuthCallback] /auth/handoff user data:", JSON.stringify(data.user));
        // setAuth set cả user + sessionId; effect [user] phía trên sẽ navigate về home.
        setAuth(data.user, data.sessionId);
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
