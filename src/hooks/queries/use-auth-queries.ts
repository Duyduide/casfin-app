import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import type { AuthUser } from "@/src/stores/auth.store";

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: () => apiClient.get<AuthUser>("/auth/me").then((r) => r.data),
  });
}
