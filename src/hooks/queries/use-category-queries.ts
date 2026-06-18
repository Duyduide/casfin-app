import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface Category {
  id: string;
  name: string;
  icon: string;
  type: "income" | "expense";
  isDefault: boolean;
}

export const categoryKeys = {
  all: ["categories"] as const,
  list: (type?: "income" | "expense") =>
    [...categoryKeys.all, "list", type ?? "all"] as const,
};

export function useCategories(type?: "income" | "expense") {
  return useQuery({
    queryKey: categoryKeys.list(type),
    queryFn: () =>
      apiClient
        .get<Category[]>("/categories", { params: type ? { type } : undefined })
        .then((r) => r.data),
  });
}
