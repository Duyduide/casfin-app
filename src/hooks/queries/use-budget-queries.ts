import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface Budget {
  id: string;
  categoryId: string;
  category: { id: string; name: string; icon: string; type: string } | null;
  limitAmount: string;
  usedAmount: string;
  period: "weekly" | "monthly" | "yearly";
  createdAt: string;
}

export const budgetKeys = {
  all: ["budgets"] as const,
  list: () => [...budgetKeys.all, "list"] as const,
};

export function useBudgets() {
  return useQuery({
    queryKey: budgetKeys.list(),
    queryFn: () => apiClient.get<Budget[]>("/budgets").then((r) => r.data),
  });
}
