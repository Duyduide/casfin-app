import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { transactionKeys, type Transaction } from "@/src/hooks/queries/use-transaction-queries";
import { budgetKeys } from "@/src/hooks/queries/use-budget-queries";

export interface CreateTransactionBody {
  accountId: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  categoryId?: string;
  note?: string;
  date: string;
  toAccountId?: string;
}

export interface BudgetAlert {
  potId: string;
  limitAmount: number;
  usedAmount: number;
  exceededBy: number;
}

export interface CreateTransactionResponse {
  data: Transaction;
  budgetAlert?: BudgetAlert;
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTransactionBody) =>
      apiClient
        .post<CreateTransactionResponse>("/transactions", body)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: transactionKeys.all });
      qc.invalidateQueries({ queryKey: budgetKeys.all });
    },
  });
}

export interface UpdateTransactionBody {
  amount?: number;
  categoryId?: string | null;
  note?: string | null;
  date?: string;
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & UpdateTransactionBody) =>
      apiClient.put(`/transactions/${id}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: transactionKeys.all }),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/transactions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: transactionKeys.all }),
  });
}

export interface SuggestCategoryResponse {
  categoryId: string;
  categoryName: string;
}

export function useSuggestCategory() {
  return useMutation({
    mutationFn: (body: { description: string; amount: number; type?: 'income' | 'expense' }) =>
      apiClient
        .post<SuggestCategoryResponse>("/transactions/suggest-category", body)
        .then((r) => r.data),
  });
}

export interface ClassifyUncategorizedResponse {
  processed: number;
  classified: number;
}

export function useClassifyUncategorized() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient
        .post<ClassifyUncategorizedResponse>("/transactions/classify-uncategorized")
        .then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: transactionKeys.all }),
  });
}
