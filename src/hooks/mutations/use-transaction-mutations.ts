import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import { transactionKeys, type Transaction } from "@/src/hooks/queries/use-transaction-queries";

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
    },
  });
}

export interface SuggestCategoryResponse {
  categoryId: string;
  categoryName: string;
}

export function useSuggestCategory() {
  return useMutation({
    mutationFn: (body: { description: string; amount: number }) =>
      apiClient
        .post<SuggestCategoryResponse>("/transactions/suggest-category", body)
        .then((r) => r.data),
  });
}
