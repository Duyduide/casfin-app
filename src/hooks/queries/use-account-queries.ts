import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface Account {
  id: string;
  name: string;
  type: "cash" | "bank" | "credit_card" | "e_wallet";
  balance: string;
  currency: string;
  bankConnectionId: string | null;
  accountNumber: string | null;
  accountHolderName: string | null;
}

export const accountKeys = {
  all: ["accounts"] as const,
  list: () => [...accountKeys.all, "list"] as const,
};

export function useAccounts() {
  return useQuery({
    queryKey: accountKeys.list(),
    queryFn: () => apiClient.get<Account[]>("/accounts").then((r) => r.data),
  });
}
