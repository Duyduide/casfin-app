import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";
import type { Account } from "@/src/hooks/queries/use-account-queries";

export type BankAccount = Pick<
  Account,
  "id" | "name" | "type" | "balance" | "currency" | "accountNumber" | "accountHolderName"
>;

export interface BankConnection {
  id: string;
  bankCode: string;
  bankName: string;
  bankLogoUrl: string;
  maxHistoryDays: number;
  lastSyncedAt: string | null;
  accounts: BankAccount[];
}

export const bankConnectionKeys = {
  all: ["bank-connections"] as const,
  list: () => [...bankConnectionKeys.all, "list"] as const,
};

export function useBankConnections() {
  return useQuery({
    queryKey: bankConnectionKeys.list(),
    queryFn: () =>
      apiClient.get<BankConnection[]>("/bank-connections").then((r) => r.data),
  });
}
