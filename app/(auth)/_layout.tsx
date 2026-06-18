import { Redirect, Stack } from "expo-router";
import { useAuthStore } from "@/src/stores";

export default function AuthLayout() {
  const user = useAuthStore((s) => s.user);

  // Nếu đã đăng nhập (user được set sau SSO), tự động redirect về home.
  // Điều này xử lý cả trường hợp iOS (setUser từ mutation onSuccess)
  // mà không cần gọi router.replace() thủ công.
  if (user) return <Redirect href="/(app)/(tabs)" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
