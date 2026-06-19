import { ActivityIndicator, AppState, View } from "react-native";
import { Redirect, Stack } from "expo-router";
import { useEffect, useRef } from "react";
import { useAuthStore } from "@/src/stores";
import { colors } from "@/src/theme";
import apiClient from "@/src/api/client";

const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000; // 5 phút

function useSessionHeartbeat() {
  const user = useAuthStore((s) => s.user);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!user) return;

    // skipAuthRedirect: true — heartbeat là background job, không được trigger auto-logout.
    // Logout sẽ xảy ra tự nhiên khi user thực hiện action thực sự và nhận 401.
    const ping = () =>
      apiClient
        .get("/auth/heartbeat", { skipAuthRedirect: true })
        .catch(() => {});

    // Delay 2s trước khi ping đầu tiên — tránh race condition trên Android
    // nơi cookie từ handoff chưa được persist vào cookie jar kịp.
    const initialTimer = setTimeout(() => {
      ping();
      timerRef.current = setInterval(ping, HEARTBEAT_INTERVAL_MS);
    }, 2000);

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") ping(); // ping ngay khi app trở về foreground
    });

    return () => {
      clearTimeout(initialTimer);
      if (timerRef.current) clearInterval(timerRef.current);
      subscription.remove();
    };
  }, [user]);
}

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);

  useSessionHeartbeat();

  if (!hasHydrated) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!user) return <Redirect href="/(auth)/login" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="add-transaction" options={{ presentation: "modal" }} />
      <Stack.Screen name="edit-transaction" options={{ presentation: "modal" }} />
      <Stack.Screen name="accounts" />
      <Stack.Screen name="categories" />
    </Stack>
  );
}
