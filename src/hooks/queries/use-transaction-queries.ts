import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface TransactionCategory {
  id: string;
  name: string;
  icon: string;
  type: "income" | "expense";
  isDebtRelated: boolean;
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
  debtId: string | null;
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
  availableAsDebtSource?: "lend" | "borrow";
  availableAsDebtPayment?: "lend" | "borrow";
}

export const transactionKeys = {
  all: ["transactions"] as const,
  list: (filters: TransactionFilters) =>
    [...transactionKeys.all, "list", filters] as const,
  infinite: (filters: Omit<TransactionFilters, "page">) =>
    [...transactionKeys.all, "infinite", filters] as const,
  availableDebtSource: (debtType: "lend" | "borrow") =>
    [...transactionKeys.all, "available-debt-source", debtType] as const,
  availableDebtPayment: (debtType: "lend" | "borrow") =>
    [...transactionKeys.all, "available-debt-payment", debtType] as const,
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

// Lấy giao dịch Cho vay/Đi vay chưa được gắn vào khoản nợ nào
export function useAvailableDebtSourceTransactions(debtType: "lend" | "borrow") {
  return useQuery({
    queryKey: transactionKeys.availableDebtSource(debtType),
    queryFn: () =>
      apiClient
        .get<TransactionListResponse>("/transactions", {
          params: { availableAsDebtSource: debtType, limit: 100 },
        })
        .then((r) => r.data.data),
  });
}

// Lấy giao dịch Thu nợ/Trả nợ chưa được ghi nhận làm thanh toán
export function useAvailableDebtPaymentTransactions(debtType: "lend" | "borrow") {
  return useQuery({
    queryKey: transactionKeys.availableDebtPayment(debtType),
    queryFn: () =>
      apiClient
        .get<TransactionListResponse>("/transactions", {
          params: { availableAsDebtPayment: debtType, limit: 100 },
        })
        .then((r) => r.data.data),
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
