import { Redirect } from "expo-router";
import { useAuthStore } from "@/src/stores";

export default function Index() {
  const token = useAuthStore((state) => state.token);
  return <Redirect href={token ? "/(app)/(tabs)" : "/(auth)/login"} />;
}
