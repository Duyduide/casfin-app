import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface TransactionCategory {
  id: string;
  name: string;
  icon: string;
  type: string;
}

export interface Transaction {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  category: TransactionCategory | null;
  note: string | null;
  imageUrl: string | null;
  date: string;
  status: "confirmed" | "pending_bank_confirm";
}

export interface TransactionListResponse {
  data: Transaction[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface TransactionFilters {
  accountId?: string;
  type?: "income" | "expense" | "transfer";
  categoryId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const transactionKeys = {
  all: ["transactions"] as const,
  list: (filters: TransactionFilters) =>
    [...transactionKeys.all, "list", filters] as const,
  infinite: (filters: Omit<TransactionFilters, "page">) =>
    [...transactionKeys.all, "infinite", filters] as const,
};

export function useTransactions(filters: TransactionFilters = {}) {
  return useQuery({
    queryKey: transactionKeys.list(filters),
    queryFn: () =>
      apiClient
        .get<TransactionListResponse>("/transactions", { params: filters })
        .then((r) => r.data),
  });
}

export function useInfiniteTransactions(
  filters: Omit<TransactionFilters, "page"> = {}
) {
  const { limit = 20, ...rest } = filters;
  return useInfiniteQuery({
    queryKey: transactionKeys.infinite({ ...rest, limit }),
    queryFn: ({ pageParam }: { pageParam: number }) =>
      apiClient
        .get<TransactionListResponse>("/transactions", {
          params: { ...rest, limit, page: pageParam },
        })
        .then((r) => r.data),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages
        ? lastPage.meta.page + 1
        : undefined,
  });
}
