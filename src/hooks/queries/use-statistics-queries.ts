import { useQuery } from "@tanstack/react-query";
import apiClient from "@/src/api/client";

export interface CashFlowPeriod {
  period: string;
  income: number;
  expense: number;
}

export interface CategoryStat {
  categoryId: string;
  _sum: { amount: string };
}

export const statisticsKeys = {
  all: ["statistics"] as const,
  cashFlow: (params: object) =>
    [...statisticsKeys.all, "cash-flow", params] as const,
  byCategory: (params: object) =>
    [...statisticsKeys.all, "by-category", params] as const,
};

export function useCashFlow(params: {
  from: string;
  to: string;
  groupBy?: "day" | "week" | "month";
}) {
  return useQuery({
    queryKey: statisticsKeys.cashFlow(params),
    queryFn: () =>
      apiClient
        .get<CashFlowPeriod[]>("/statistics/cash-flow", { params })
        .then((r) => r.data),
  });
}

export function useStatsByCategory(params: {
  from: string;
  to: string;
  type?: "income" | "expense";
}) {
  return useQuery({
    queryKey: statisticsKeys.byCategory(params),
    queryFn: () =>
      apiClient
        .get<CategoryStat[]>("/statistics/by-category", { params })
        .then((r) => r.data),
  });
}
