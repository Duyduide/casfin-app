import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export const authKeys = {
  all: ["auth"] as const,
  profile: () => [...authKeys.all, "profile"] as const,
};

export function useProfile() {
  return useQuery({
    queryKey: authKeys.profile(),
    queryFn: () => apiClient.get("/auth/profile").then((r) => r.data),
  });
}
