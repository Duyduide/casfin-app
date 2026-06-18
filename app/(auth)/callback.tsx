import { Redirect } from "expo-router";

// Route /callback — không được dùng. Redirect về login cho an toàn.
export default function Callback() {
  return <Redirect href="/(auth)/login" />;
}
