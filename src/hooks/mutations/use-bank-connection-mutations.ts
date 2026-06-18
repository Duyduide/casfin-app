import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { bankConnectionKeys } from "@/src/hooks/queries/use-bank-connection-queries";
import { accountKeys } from "@/src/hooks/queries/use-account-queries";

export function useStartBankLink() {
  return useMutation({
    mutationFn: () =>
      apiClient
        .post<{ linkUrl: string }>("/bank-connections/start")
        .then((r) => r.data),
  });
}

export function useSyncBankConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fromDate, toDate }: { id: string; fromDate?: string; toDate?: string }) =>
      apiClient
        .post<{ message: string }>(`/bank-connections/${id}/sync`, { fromDate, toDate })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bankConnectionKeys.all });
      qc.invalidateQueries({ queryKey: accountKeys.all });
    },
  });
}
