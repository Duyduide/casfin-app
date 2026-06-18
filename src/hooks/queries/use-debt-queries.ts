import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface DebtPayment {
  id: string;
  amount: string;
  note: string | null;
  createdAt: string;
}

export interface Debt {
  id: string;
  contactName: string;
  type: "lend" | "borrow";
  amount: string;
  remainingAmount: string;
  note: string | null;
  dueDate: string | null;
  payments: DebtPayment[];
}

export const debtKeys = {
  all: ["debts"] as const,
  list: (type?: "lend" | "borrow") => [...debtKeys.all, "list", type ?? "all"] as const,
};

export function useDebts(type?: "lend" | "borrow") {
  return useQuery({
    queryKey: debtKeys.list(type),
    queryFn: () =>
      apiClient
        .get<Debt[]>("/debts", { params: type ? { type } : undefined })
        .then((r) => r.data),
  });
}
