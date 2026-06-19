import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { colors, fontSize, fontWeight, spacing, radius, shadow } from "@/src/theme";
import { formatShortVND, formatMonthYear, getMonthRange } from "@/src/utils/format";
import {
  useCashFlow,
  useStatsByCategory,
  CashFlowPeriod,
  statisticsKeys,
} from "@/src/hooks/queries/use-statistics-queries";
import { useCategories, categoryKeys } from "@/src/hooks/queries/use-category-queries";
import { useQueryClient } from "@tanstack/react-query";

// ── Constants ─────────────────────────────────────────────────────────────────

const CHART_H = 160;
const BAR_W = 13;
const BAR_GAP = 5;
const GROUP_W = BAR_W * 2 + BAR_GAP + 12; // ~43px per day group

const CAT_PALETTE = [
  "#7C3AED", "#2563EB", "#0891B2", "#059669", "#D97706",
  "#DC2626", "#DB2777", "#4F46E5", "#0D9488", "#65A30D",
];

type StatTab = "cashflow" | "category";
type CatTypeFilter = "expense" | "income";

interface EnrichedCat {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  pct: number;
  color: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function prevMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
}
function nextMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}
function isCurrentMonth(d: Date): boolean {
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}
function dayLabel(period: string): string {
  return String(parseInt(period.slice(8, 10), 10));
}

// ── SegControl ────────────────────────────────────────────────────────────────

function SegControl({
  options,
  value,
  onChange,
  wrapperStyle,
}: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
  wrapperStyle?: object;
}) {
  return (
    <View style={[s.segWrapper, wrapperStyle]}>
      {options.map((opt) => (
        <Pressable
          key={opt.value}
          onPress={() => onChange(opt.value)}
          style={[s.segBtn, value === opt.value && s.segActive]}
        >
          <Text style={[s.segLabel, value === opt.value && s.segLabelActive]}>
            {opt.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── SummaryCard ───────────────────────────────────────────────────────────────

function SummaryCard({ income, expense }: { income: number; expense: number }) {
  const savings = income - expense;
  return (
    <View style={s.summaryCard}>
      <View style={s.summaryItem}>
        <Text style={s.summaryLabel}>Thu nhập</Text>
        <Text style={[s.summaryVal, { color: colors.income }]}>{formatShortVND(income)}</Text>
      </View>
      <View style={s.summarySep} />
      <View style={s.summaryItem}>
        <Text style={s.summaryLabel}>Chi tiêu</Text>
        <Text style={[s.summaryVal, { color: colors.expense }]}>{formatShortVND(expense)}</Text>
      </View>
      <View style={s.summarySep} />
      <View style={s.summaryItem}>
        <Text style={s.summaryLabel}>Tiết kiệm</Text>
        <Text style={[s.summaryVal, { color: savings >= 0 ? colors.income : colors.expense }]}>
          {formatShortVND(savings)}
        </Text>
      </View>
    </View>
  );
}

// ── BarChart ──────────────────────────────────────────────────────────────────

function BarChart({ data }: { data: CashFlowPeriod[] }) {
  const maxVal = useMemo(
    () => Math.max(1, ...data.flatMap((d) => [d.income, d.expense])),
    [data]
  );

  if (data.length === 0) {
    return (
      <View style={s.emptyBox}>
        <Ionicons name="bar-chart-outline" size={40} color={colors.textMuted} />
        <Text style={s.emptyTxt}>Không có giao dịch</Text>
      </View>
    );
  }

  return (
    <View style={s.chartCard}>
      <View style={s.legend}>
        <View style={s.legendItem}>
          <View style={[s.legendDot, { backgroundColor: colors.income }]} />
          <Text style={s.legendTxt}>Thu nhập</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.legendDot, { backgroundColor: colors.expense }]} />
          <Text style={s.legendTxt}>Chi tiêu</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chartScrollInner}>
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          {data.map((d) => {
            const incH = Math.max(2, (d.income / maxVal) * CHART_H);
            const expH = Math.max(2, (d.expense / maxVal) * CHART_H);
            return (
              <View key={d.period} style={{ width: GROUP_W, alignItems: "center" }}>
                <View style={{ flexDirection: "row", alignItems: "flex-end", height: CHART_H, marginBottom: 6 }}>
                  <View style={{ width: BAR_W, height: incH, backgroundColor: colors.income, borderRadius: 3, marginRight: BAR_GAP }} />
                  <View style={{ width: BAR_W, height: expH, backgroundColor: colors.expense, borderRadius: 3 }} />
                </View>
                <Text style={s.barLabel}>{dayLabel(d.period)}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

// ── CashFlowTab ───────────────────────────────────────────────────────────────

function CashFlowTab({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useCashFlow({ from, to, groupBy: "day" });

  const totalIncome = useMemo(() => data?.reduce((s, d) => s + d.income, 0) ?? 0, [data]);
  const totalExpense = useMemo(() => data?.reduce((s, d) => s + d.expense, 0) ?? 0, [data]);

  if (isLoading) {
    return (
      <View style={s.loadCenter}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <SummaryCard income={totalIncome} expense={totalExpense} />
      <BarChart data={data ?? []} />
    </View>
  );
}

// ── CategoryTab ───────────────────────────────────────────────────────────────

function CategoryTab({ from, to }: { from: string; to: string }) {
  const [catType, setCatType] = useState<CatTypeFilter>("expense");

  const { data: stats, isLoading: loadingStats } = useStatsByCategory({ from, to, type: catType });
  const { data: cats, isLoading: loadingCats } = useCategories(catType);

  const enriched = useMemo((): EnrichedCat[] => {
    if (!stats || !cats) return [];

    let uncategorizedAmount = 0;
    const matched = stats
      .map((stat, i) => {
        if (!stat.categoryId) {
          uncategorizedAmount += parseFloat(stat._sum.amount);
          return null;
        }
        const cat = cats.find((c) => c.id === stat.categoryId);
        if (!cat) {
          // category đã bị xóa — gom vào nhóm chưa phân loại
          uncategorizedAmount += parseFloat(stat._sum.amount);
          return null;
        }
        return {
          categoryId: stat.categoryId,
          name: cat.name,
          icon: cat.icon,
          amount: parseFloat(stat._sum.amount),
          color: CAT_PALETTE[i % CAT_PALETTE.length],
        };
      })
      .filter((e): e is Omit<EnrichedCat, "pct"> => e !== null)
      .sort((a, b) => b.amount - a.amount);

    if (uncategorizedAmount > 0) {
      matched.push({
        categoryId: "__uncategorized__",
        name: "Chưa phân loại",
        icon: "❓",
        amount: uncategorizedAmount,
        color: "#9CA3AF",
      });
    }

    const total = matched.reduce((sum, c) => sum + c.amount, 0);
    return matched.map((cat) => ({
      ...cat,
      pct: total > 0 ? cat.amount / total : 0,
    }));
  }, [stats, cats]);

  const total = useMemo(() => enriched.reduce((s, c) => s + c.amount, 0), [enriched]);
  const isLoading = loadingStats || loadingCats;

  return (
    <View style={{ gap: spacing.sm }}>
      {/* Type filter chips */}
      <View style={s.filterRow}>
        {(["expense", "income"] as CatTypeFilter[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setCatType(t)}
            style={[s.chip, catType === t && s.chipActive]}
          >
            <Text style={[s.chipTxt, catType === t && s.chipTxtActive]}>
              {t === "expense" ? "Chi tiêu" : "Thu nhập"}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View style={s.loadCenter}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : enriched.length === 0 ? (
        <View style={s.emptyBox}>
          <Ionicons name="pie-chart-outline" size={40} color={colors.textMuted} />
          <Text style={s.emptyTxt}>Không có dữ liệu</Text>
        </View>
      ) : (
        <>
          {/* Total */}
          <View style={s.totalCard}>
            <Text style={s.totalLabel}>
              {catType === "expense" ? "Tổng chi tiêu" : "Tổng thu nhập"}
            </Text>
            <Text style={[s.totalVal, { color: catType === "expense" ? colors.expense : colors.income }]}>
              {formatShortVND(total)}
            </Text>
          </View>

          {/* Stacked color bar */}
          <View style={s.stackedBar}>
            {enriched.map((cat) => (
              <View
                key={cat.categoryId}
                style={{ flex: Math.max(cat.pct * 100, 0.5), backgroundColor: cat.color }}
              />
            ))}
          </View>

          {/* Category list */}
          <View style={s.catList}>
            {enriched.map((cat, i) => (
              <View key={cat.categoryId}>
                {i > 0 && <View style={s.catDivider} />}
                <View style={s.catRow}>
                  <View style={[s.catColorBar, { backgroundColor: cat.color }]} />
                  <Text style={s.catIcon}>{cat.icon}</Text>
                  <View style={s.catInfo}>
                    <View style={s.catNameRow}>
                      <Text style={s.catName}>{cat.name}</Text>
                      <Text style={[s.catPct, { color: cat.color }]}>
                        {Math.round(cat.pct * 100)}%
                      </Text>
                    </View>
                    <View style={s.catBarTrack}>
                      <View
                        style={[
                          s.catBarFill,
                          {
                            width: `${Math.round(cat.pct * 100)}%`,
                            backgroundColor: cat.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={s.catAmt}>{formatShortVND(cat.amount)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function StatisticsScreen() {
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [activeTab, setActiveTab] = useState<StatTab>("cashflow");
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const { from, to } = useMemo(() => getMonthRange(month), [month]);
  const atCurrentMonth = isCurrentMonth(month);

  const handlePrev = useCallback(() => setMonth((m) => prevMonth(m)), []);
  const handleNext = useCallback(() => {
    if (!atCurrentMonth) setMonth((m) => nextMonth(m));
  }, [atCurrentMonth]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: statisticsKeys.all }),
      queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
    ]);
    setRefreshing(false);
  }, [queryClient]);

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Thống kê</Text>
      </View>

      {/* Month navigator */}
      <View style={s.monthNav}>
        <TouchableOpacity onPress={handlePrev} style={s.monthNavBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.monthLabel}>{formatMonthYear(month)}</Text>
        <TouchableOpacity
          onPress={handleNext}
          style={s.monthNavBtn}
          hitSlop={8}
          disabled={atCurrentMonth}
        >
          <Ionicons
            name="chevron-forward"
            size={20}
            color={atCurrentMonth ? colors.textMuted : colors.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Tab switcher */}
      <SegControl
        options={[
          { label: "Dòng tiền", value: "cashflow" },
          { label: "Theo danh mục", value: "category" },
        ]}
        value={activeTab}
        onChange={(v) => setActiveTab(v as StatTab)}
      />

      {/* Content */}
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {activeTab === "cashflow" ? (
          <CashFlowTab from={from} to={to} />
        ) : (
          <CategoryTab from={from} to={to} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },

  // Month navigator
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  monthNavBtn: { padding: spacing.xs },
  monthLabel: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    minWidth: 130,
    textAlign: "center",
  },

  // Segmented control
  segWrapper: {
    flexDirection: "row",
    backgroundColor: colors.theme,
    borderRadius: radius.lg,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    padding: 3,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: radius.md,
  },
  segActive: {
    backgroundColor: colors.surface,
    ...shadow.sm,
  },
  segLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  segLabelActive: {
    color: colors.primary,
    fontWeight: fontWeight.semibold,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, paddingTop: spacing.xs },

  // Loading / empty
  loadCenter: {
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    height: 200,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    gap: spacing.sm,
    ...shadow.sm,
  },
  emptyTxt: {
    fontSize: fontSize.base,
    color: colors.textMuted,
  },

  // Summary card
  summaryCard: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.sm,
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 4 },
  summarySep: {
    width: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  summaryVal: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },

  // Bar chart
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    ...shadow.sm,
    overflow: "hidden",
  },
  legend: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendTxt: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  chartScrollInner: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  barLabel: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: "center",
  },

  // Filter chips
  filterRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipTxt: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  chipTxtActive: {
    color: colors.textInverse,
  },

  // Total card
  totalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...shadow.sm,
  },
  totalLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  totalVal: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
  },

  // Stacked bar
  stackedBar: {
    flexDirection: "row",
    height: 20,
    borderRadius: radius.sm,
    overflow: "hidden",
  },

  // Category list
  catList: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.xs,
    ...shadow.sm,
  },
  catDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginLeft: spacing.md + 4 + 32 + spacing.sm, // align under text
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    gap: spacing.sm,
  },
  catColorBar: {
    width: 4,
    height: 36,
    borderRadius: 2,
  },
  catIcon: {
    fontSize: 22,
    width: 32,
    textAlign: "center",
  },
  catInfo: { flex: 1 },
  catNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  catName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  catPct: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  catBarTrack: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 4,
  },
  catBarFill: {
    height: 5,
    borderRadius: 3,
  },
  catAmt: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
});
