import { useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  useReducedMotion,
  Easing,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useLogin, SsoError } from "@/src/hooks/mutations/use-auth-mutations";
import { colors, spacing, radius, fontSize, fontWeight, shadow } from "@/src/theme";

const DURATION = 350;
const ease = Easing.out(Easing.cubic);

function getSsoErrorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof SsoError) {
    if (error.code === "cancelled") return null; // user tự đóng — không hiện lỗi
    if (error.code === "invalid_state") return "Phiên đăng nhập không hợp lệ. Vui lòng thử lại.";
    return "Đăng nhập thất bại. Vui lòng thử lại.";
  }
  return "Không thể kết nối. Kiểm tra lại kết nối mạng.";
}

export default function LoginScreen() {
  const { mutate: login, isPending, error } = useLogin();
  const errorMessage = getSsoErrorMessage(error);
  const reducedMotion = useReducedMotion();

  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.8);
  const titleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const titleY = useSharedValue(reducedMotion ? 0 : 24);
  const taglineOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const bottomOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const bottomY = useSharedValue(reducedMotion ? 0 : 32);

  useEffect(() => {
    if (reducedMotion) return;

    logoOpacity.value = withTiming(1, { duration: DURATION, easing: ease });
    logoScale.value = withTiming(1, { duration: DURATION, easing: ease });

    titleOpacity.value = withDelay(150, withTiming(1, { duration: DURATION, easing: ease }));
    titleY.value = withDelay(150, withTiming(0, { duration: DURATION, easing: ease }));

    taglineOpacity.value = withDelay(250, withTiming(1, { duration: DURATION, easing: ease }));

    bottomOpacity.value = withDelay(400, withTiming(1, { duration: DURATION, easing: ease }));
    bottomY.value = withDelay(400, withTiming(0, { duration: DURATION, easing: ease }));
  }, [reducedMotion]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleY.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  const bottomStyle = useAnimatedStyle(() => ({
    opacity: bottomOpacity.value,
    transform: [{ translateY: bottomY.value }],
  }));

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Top branding */}
      <View style={styles.brandSection}>
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <View style={styles.logoBox}>
            <Ionicons name="wallet" size={36} color={colors.primary} />
          </View>
        </Animated.View>

        <Animated.View style={titleStyle}>
          <Text style={styles.appName}>CasFin</Text>
        </Animated.View>

        <Animated.View style={taglineStyle}>
          <Text style={styles.tagline}>Quản lý tài chính cá nhân</Text>
        </Animated.View>
      </View>

      {/* Bottom CTA */}
      <Animated.View style={[styles.bottomSection, bottomStyle]}>
        {errorMessage && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.loginButton,
            pressed && styles.loginButtonPressed,
          ]}
          onPress={() => login()}
          disabled={isPending}
          accessibilityRole="button"
          accessibilityLabel="Đăng nhập với Casso"
        >
          {isPending ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <>
              <View style={styles.cassoLogo}>
                <Text style={styles.cassoLogoText}>C</Text>
              </View>
              <Text style={styles.loginButtonText}>Đăng nhập với Casso</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.footerText}>
          Được bảo mật bởi Casso SSO · PKCE
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: "space-between",
  },
  brandSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  logoWrap: {
    marginBottom: spacing.sm,
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.lg,
  },
  appName: {
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    color: colors.textInverse,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.regular,
    color: colors.secondary,
    letterSpacing: 0.2,
  },
  bottomSection: {
    paddingHorizontal: spacing.lg,
    paddingBottom: Platform.OS === "android" ? spacing.xl : spacing.md,
    gap: spacing.md,
    alignItems: "center",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.dangerLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    width: "100%",
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.danger,
    fontWeight: fontWeight.medium,
    flex: 1,
  },
  loginButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    width: "100%",
    minHeight: 52,
    ...shadow.md,
  },
  loginButtonPressed: {
    opacity: 0.88,
  },
  cassoLogo: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  cassoLogoText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textInverse,
  },
  loginButtonText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
  },
  footerText: {
    fontSize: fontSize.xs,
    color: "rgba(255,255,255,0.45)",
    textAlign: "center",
  },
});
