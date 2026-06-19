import React, { useState, useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  useInfiniteTransactions,
  type Transaction,
} from "@/src/hooks/queries/use-transaction-queries";
import { useClassifyUncategorized } from "@/src/hooks/mutations/use-transaction-mutations";
import { useCategories } from "@/src/hooks/queries/use-category-queries";
import { useAccounts, type Account } from "@/src/hooks/queries/use-account-queries";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";
import { formatVND, getMonthRange, formatMonthYear } from "@/src/utils/format";

// ─── types ────────────────────────────────────────────────────────────────────

type TypeFilter = "all" | "income" | "expense";

interface DateGroup {
  dateKey: string;
  label: string;
  transactions: Transaction[];
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatGroupDate(dateKey: string): string {
  const now = new Date();
  const todayKey = localDateStr(now);
  const yestKey = localDateStr(new Date(now.getTime() - 86_400_000));
  if (dateKey === todayKey) return "Hôm nay";
  if (dateKey === yestKey) return "Hôm qua";
  const [y, mo, d] = dateKey.split("-");
  return `${parseInt(d)}/${parseInt(mo)}/${y}`;
}

function groupTransactions(transactions: Transaction[]): DateGroup[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = tx.date.slice(0, 10);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(tx);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, txs]) => ({
      dateKey,
      label: formatGroupDate(dateKey),
      transactions: txs,
    }));
}

function txAmountColor(type: string) {
  if (type === "income") return colors.income;
  if (type === "expense") return colors.expense;
  return colors.transfer;
}
function txPrefix(type: string) {
  if (type === "income") return "+";
  if (type === "expense") return "-";
  return "";
}
function txIconBg(type: string) {
  if (type === "income") return colors.successLight;
  if (type === "expense") return colors.dangerLight;
  return colors.secondaryLight;
}
function prevMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
}
function nextMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}
function isFutureMonth(d: Date) {
  const now = new Date();
  return (
    d.getFullYear() > now.getFullYear() ||
    (d.getFullYear() === now.getFullYear() && d.getMonth() > now.getMonth())
  );
}

// ─── sub-components ───────────────────────────────────────────────────────────

function Skeleton({ w, h, br = radius.sm }: { w?: number; h: number; br?: number }) {
  return (
    <View
      style={{ width: w, height: h, borderRadius: br, backgroundColor: "rgba(0,0,0,0.08)" }}
    />
  );
}

const TransactionRow = React.memo(function TransactionRow({
  tx,
  account,
  onPress,
}: {
  tx: Transaction;
  account?: Account;
  onPress?: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [s.txItem, pressed && s.pressed]} onPress={onPress}>
      <View style={[s.txIconBox, { backgroundColor: txIconBg(tx.type) }]}>
        <Text style={s.txEmoji}>{tx.category?.icon ?? "💸"}</Text>
      </View>
      <View style={s.txInfo}>
        <Text style={s.txCategory} numberOfLines={1}>
          {tx.category?.name ?? "Khác"}
        </Text>
        {tx.note ? (
          <Text style={s.txNote} numberOfLines={1}>
            {tx.note}
          </Text>
        ) : null}
        {account ? (
          <View style={s.txAccountTag}>
            <Ionicons
              name={ACCOUNT_STYLES[account.type]?.icon ?? "wallet-outline"}
              size={10}
              color={colors.textMuted}
            />
            <Text style={s.txAccountName} numberOfLines={1}>
              {account.name}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={s.txRight}>
        <Text style={[s.txAmount, { color: txAmountColor(tx.type) }]}>
          {txPrefix(tx.type)}
          {formatVND(tx.amount)}
        </Text>
        {tx.status === "pending_bank_confirm" && (
          <Text style={s.txPending}>Chờ xác nhận</Text>
        )}
      </View>
    </Pressable>
  );
});

const DateGroupCard = React.memo(function DateGroupCard({
  group,
  accountMap,
  onPressTx,
}: {
  group: DateGroup;
  accountMap: Record<string, Account>;
  onPressTx: (tx: Transaction) => void;
}) {
  return (
    <View style={s.groupContainer}>
      <Text style={s.dateLabel}>{group.label}</Text>
      <View style={s.txCard}>
        {group.transactions.map((tx, i) => (
          <React.Fragment key={tx.id}>
            <TransactionRow
              tx={tx}
              account={accountMap[tx.accountId]}
              onPress={() => onPressTx(tx)}
            />
            {i < group.transactions.length - 1 && <View style={s.txDivider} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
});

function SkeletonGroupCard({ txCount = 2 }: { txCount?: number }) {
  return (
    <View style={s.groupContainer}>
      <Skeleton w={80} h={13} />
      <View style={[s.txCard, { marginTop: spacing.xs }]}>
        {Array.from({ length: txCount }).map((_, i) => (
          <React.Fragment key={i}>
            <View style={s.txItem}>
              <Skeleton w={44} h={44} br={radius.md} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton w={90} h={13} />
                <Skeleton w={130} h={11} />
              </View>
              <Skeleton w={72} h={13} />
            </View>
            {i < txCount - 1 && <View style={s.txDivider} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

// ─── main screen ──────────────────────────────────────────────────────────────

const CHIPS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "income", label: "Thu nhập" },
  { key: "expense", label: "Chi tiêu" },
];

const ACCOUNT_STYLES: Record<string, { icon: keyof typeof Ionicons.glyphMap }> = {
  cash:        { icon: "cash-outline" },
  bank:        { icon: "card-outline" },
  credit_card: { icon: "card" },
  e_wallet:    { icon: "phone-portrait-outline" },
};

export default function TransactionsScreen() {
  const [selectedMonth, setSelectedMonth] = useState(() => new Date());
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>();
  const [selectedAccountId, setSelectedAccountId] = useState<string | undefined>();

  const { from, to } = useMemo(() => getMonthRange(selectedMonth), [selectedMonth]);
  const apiType = typeFilter === "all" ? undefined : typeFilter;

  const classify = useClassifyUncategorized();

  const handleClassify = useCallback(async () => {
    try {
      const result = await classify.mutateAsync();
      Alert.alert(
        "Phân loại hoàn tất",
        result.processed === 0
          ? "Không có giao dịch nào cần phân loại."
          : `Đã phân loại ${result.classified}/${result.processed} giao dịch.`,
      );
    } catch {
      Alert.alert("Lỗi", "Không thể phân loại giao dịch. Vui lòng thử lại.");
    }
  }, [classify]);

  const { data: accounts = [] } = useAccounts();
  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])) as Record<string, Account>,
    [accounts]
  );
  const { data: categoriesData } = useCategories();

  const filteredCategories = useMemo(() => {
    if (!categoriesData) return [];
    if (typeFilter === "all") return categoriesData;
    return categoriesData.filter((c) => c.type === typeFilter);
  }, [categoriesData, typeFilter]);

  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
    isRefetching,
  } = useInfiniteTransactions({ type: apiType, accountId: selectedAccountId, categoryId: selectedCategoryId, from, to, limit: 20 });

  const groups = useMemo(() => {
    const allTx = data?.pages.flatMap((p) => p.data) ?? [];
    return groupTransactions(allTx);
  }, [data]);

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handlePressTx = useCallback((tx: Transaction) => {
    router.push({
      pathname: "/(app)/edit-transaction",
      params: { tx: JSON.stringify(tx) },
    });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: DateGroup }) => (
      <DateGroupCard group={item} accountMap={accountMap} onPressTx={handlePressTx} />
    ),
    [accountMap, handlePressTx]
  );

  const keyExtractor = useCallback((item: DateGroup) => item.dateKey, []);

  const canGoNext = !isFutureMonth(nextMonth(selectedMonth));

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* ── Month Navigator ── */}
      <View style={s.monthNav}>
        <Pressable
          style={({ pressed }) => [s.monthBtn, pressed && s.pressed]}
          onPress={() => setSelectedMonth((m) => prevMonth(m))}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text style={s.monthLabel}>{formatMonthYear(selectedMonth)}</Text>
        <View style={s.monthNavRight}>
          <Pressable
            style={({ pressed }) => [s.monthBtn, pressed && s.pressed]}
            onPress={() => canGoNext && setSelectedMonth((m) => nextMonth(m))}
            hitSlop={8}
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={canGoNext ? colors.primary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.classifyBtn, classify.isPending && s.classifyBtnDisabled, pressed && s.pressed]}
            onPress={handleClassify}
            disabled={classify.isPending}
            hitSlop={4}
          >
            {classify.isPending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
                <Text style={s.classifyBtnText}>Phân loại</Text>
              </>
            )}
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.monthBtn, pressed && s.pressed]}
            onPress={() => router.push("/(app)/categories")}
            hitSlop={8}
          >
            <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* ── Filter Rows ── */}
      <View style={s.filterSection}>

      {/* Account Chips */}
      {accounts.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.categoryRow}
          contentContainerStyle={s.categoryRowContent}
        >
          <Pressable
            style={[s.chip, !selectedAccountId && s.chipActive]}
            onPress={() => setSelectedAccountId(undefined)}
            hitSlop={6}
          >
            <Text style={[s.chipText, !selectedAccountId && s.chipTextActive]}>Tất cả</Text>
          </Pressable>
          {accounts.map((acc) => {
            const active = selectedAccountId === acc.id;
            const iconName = ACCOUNT_STYLES[acc.type]?.icon ?? "wallet-outline";
            return (
              <Pressable
                key={acc.id}
                style={[s.chip, active && s.chipActive]}
                onPress={() => setSelectedAccountId(active ? undefined : acc.id)}
                hitSlop={6}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Ionicons
                    name={iconName}
                    size={13}
                    color={active ? colors.textInverse : colors.textSecondary}
                  />
                  <Text style={[s.chipText, active && s.chipTextActive]} numberOfLines={1}>
                    {acc.name}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Type Chips */}
      <View style={s.chipsRow}>
        {CHIPS.map(({ key, label }) => {
          const active = typeFilter === key;
          return (
            <Pressable
              key={key}
              style={[s.chip, active && s.chipActive]}
              onPress={() => { setTypeFilter(key); setSelectedCategoryId(undefined); }}
              hitSlop={6}
            >
              <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Category Chips */}
      {filteredCategories.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.categoryRow}
          contentContainerStyle={s.categoryRowContent}
        >
          <Pressable
            style={[s.chip, !selectedCategoryId && s.chipActive]}
            onPress={() => setSelectedCategoryId(undefined)}
            hitSlop={6}
          >
            <Text style={[s.chipText, !selectedCategoryId && s.chipTextActive]}>Tất cả</Text>
          </Pressable>
          {filteredCategories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[s.chip, active && s.chipActive]}
                onPress={() => setSelectedCategoryId(active ? undefined : cat.id)}
                hitSlop={6}
              >
                <Text style={[s.chipText, active && s.chipTextActive]}>
                  {cat.icon} {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      </View>{/* end filterSection */}

      {/* ── Content ── */}
      {isLoading ? (
        <ScrollView
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
        >
          <SkeletonGroupCard txCount={3} />
          <SkeletonGroupCard txCount={2} />
          <SkeletonGroupCard txCount={4} />
          <SkeletonGroupCard txCount={2} />
        </ScrollView>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={[s.listContent, groups.length === 0 && s.listContentGrow]}
          showsVerticalScrollIndicator={false}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isLoading}
              onRefresh={refetch}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="receipt-outline" size={48} color={colors.textMuted} />
              <Text style={s.emptyTitle}>Không có giao dịch</Text>
              <Text style={s.emptySub}>
                {typeFilter === "all"
                  ? "Chưa có giao dịch nào trong tháng này"
                  : `Không có giao dịch ${typeFilter === "income" ? "thu" : "chi"} nào`}
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={s.footer}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : !hasNextPage && groups.length > 0 ? (
              <View style={s.footer}>
                <Text style={s.footerText}>Đã tải hết giao dịch</Text>
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  // Month nav
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  monthBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  monthNavRight: { flexDirection: "row", alignItems: "center" },
  monthLabel: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },

  // Filter section wrapper — background color fills the 2px gap between rows
  filterSection: {
    backgroundColor: colors.background,
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  // Filter chips
  chipsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 34,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  chipTextActive: { color: colors.textInverse },

  // Category chips row
  categoryRow: {
    backgroundColor: colors.surface,
  },
  categoryRowContent: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  // List
  listContent: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },
  listContentGrow: { flexGrow: 1 },

  // Date group
  groupContainer: { gap: spacing.xs },
  dateLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    paddingHorizontal: spacing.xs,
    marginBottom: 2,
  },
  txCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.sm,
  },

  // Transaction row
  txItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    minHeight: 60,
  },
  txIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  txEmoji: { fontSize: 22 },
  txInfo: { flex: 1, gap: 2 },
  txCategory: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  txNote: { fontSize: fontSize.xs, color: colors.textSecondary },
  txAccountTag: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 },
  txAccountName: { fontSize: fontSize.xs, color: colors.textMuted, flex: 1 },
  txRight: { alignItems: "flex-end", gap: 2 },
  txAmount: { fontSize: fontSize.base, fontWeight: fontWeight.semibold },
  txPending: { fontSize: fontSize.xs, color: colors.warning },
  txDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderLight,
    marginLeft: 44 + spacing.sm + spacing.md,
  },

  // Empty state
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  emptyTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  emptySub: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: "center",
    maxWidth: 240,
  },

  // Footer load-more
  footer: { alignItems: "center", paddingVertical: spacing.lg },
  footerText: { fontSize: fontSize.sm, color: colors.textMuted },

  pressed: { opacity: 0.75 },

  classifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primary,
    minWidth: 36,
    minHeight: 32,
    justifyContent: "center",
  },
  classifyBtnDisabled: { opacity: 0.5 },
  classifyBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.primary,
  },
});
