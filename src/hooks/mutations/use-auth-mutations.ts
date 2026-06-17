import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import apiClient from "@/src/api/client";
import { useAuthStore } from "@/src/stores";
import type { LoginValues } from "@/src/schemas";

export function useLogin() {
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: (values: LoginValues) =>
      apiClient.post("/auth/login", values).then((r) => r.data),
    onSuccess: (data) => {
      setAuth(data.token, data.user);
      router.replace("/(app)/(tabs)");
    },
  });
}
