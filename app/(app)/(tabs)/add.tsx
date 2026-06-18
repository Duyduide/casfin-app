import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";

// Dummy screen — FAB tabBarButton overrides navigation,
// nhưng expo-router vẫn yêu cầu file tồn tại.
export default function AddScreen() {
  useEffect(() => {
    router.back();
  }, []);
  return <View />;
}
