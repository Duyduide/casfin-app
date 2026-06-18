import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { accountKeys } from "@/src/hooks/queries/use-account-queries";

type CreateAccountBody = {
  name: string;
  type: "cash" | "credit_card" | "e_wallet";
  balance?: number;
};

type UpdateAccountBody = {
  id: string;
  name: string;
  balance: number;
};

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateAccountBody) =>
      apiClient.post("/accounts", body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: accountKeys.all }),
  });
}

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateAccountBody) =>
      apiClient.put(`/accounts/${id}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: accountKeys.all }),
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/accounts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: accountKeys.all }),
  });
}
