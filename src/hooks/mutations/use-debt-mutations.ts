import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { debtKeys } from "@/src/hooks/queries/use-debt-queries";
import { transactionKeys } from "@/src/hooks/queries/use-transaction-queries";

export function useCreateDebt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      contactName: string;
      type: "lend" | "borrow";
      transactionIds: string[];
      note?: string;
      dueDate?: string;
    }) => apiClient.post("/debts", body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: debtKeys.all });
      // Transactions bị link vào debt cần refetch để cập nhật trạng thái available
      qc.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}

export function useDeleteDebt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/debts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: debtKeys.all });
      qc.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}

export function useAddPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, transactionId, note }: { id: string; transactionId: string; note?: string }) =>
      apiClient.post(`/debts/${id}/payments`, { transactionId, note }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: debtKeys.all });
      qc.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}
