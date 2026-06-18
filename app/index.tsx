import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuthStore } from "@/src/stores";
import { colors } from "@/src/theme";

export default function Index() {
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);

  // Chờ Zustand đọc xong AsyncStorage trước khi redirect
  // tránh flash màn login khi đã đăng nhập
  if (!hasHydrated) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.primary }}>
        <ActivityIndicator color={colors.textInverse} />
      </View>
    );
  }

  return <Redirect href={user ? "/(app)/(tabs)" : "/(auth)/login"} />;
}
