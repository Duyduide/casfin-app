import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { budgetKeys } from "@/src/hooks/queries/use-budget-queries";

export function useCreateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { categoryId: string; limitAmount: number; period: string }) =>
      apiClient.post("/budgets", body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}

export function useUpdateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, limitAmount }: { id: string; limitAmount: number }) =>
      apiClient.put(`/budgets/${id}`, { limitAmount }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}

export function useDeleteBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/budgets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}
