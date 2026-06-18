import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { debtKeys } from "@/src/hooks/queries/use-debt-queries";

export function useCreateDebt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      contactName: string;
      type: "lend" | "borrow";
      amount: number;
      note?: string;
      dueDate?: string;
    }) => apiClient.post("/debts", body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: debtKeys.all }),
  });
}

export function useDeleteDebt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/debts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: debtKeys.all }),
  });
}

export function useAddPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, amount, note }: { id: string; amount: number; note?: string }) =>
      apiClient.post(`/debts/${id}/payments`, { amount, note }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: debtKeys.all }),
  });
}
