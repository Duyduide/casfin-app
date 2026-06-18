import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { colors } from "@/src/theme";

// Bắt buộc trên Android: đóng Chrome Custom Tabs khi deep link này được mở.
// Không có lệnh này, openAuthSessionAsync trong accounts.tsx sẽ không resolve.
WebBrowser.maybeCompleteAuthSession();

export default function BankLinkCallbackScreen() {
  const params = useLocalSearchParams<{ publicToken?: string; error?: string }>();

  useEffect(() => {
    console.log("[BankLinkCallback] Deep link received — params:", JSON.stringify(params));
    // Việc xử lý publicToken (gọi apiClient) do handleLinkBank trong accounts.tsx đảm nhiệm
    // sau khi openAuthSessionAsync resolve. Ở đây chỉ cần navigate về accounts.
    router.replace("/(app)/accounts");
  }, []);

  return (
    <View style={s.root}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
