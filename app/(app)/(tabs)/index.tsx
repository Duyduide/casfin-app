import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, useCallback, useMemo } from "react";
import { useAuthStore } from "@/src/stores";
import { useLogout } from "@/src/hooks/mutations/use-auth-mutations";
import { useSyncBankConnection } from "@/src/hooks/mutations/use-bank-connection-mutations";
import { useAccounts, type Account } from "@/src/hooks/queries/use-account-queries";
import { useTransactions, type Transaction } from "@/src/hooks/queries/use-transaction-queries";
import { useCashFlow } from "@/src/hooks/queries/use-statistics-queries";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";
import { formatVND, formatDate, getMonthRange, formatMonthYear } from "@/src/utils/format";

// ─── helpers ─────────────────────────────────────────────────────────────────

const ACCOUNT_STYLES: Record<
  string,
  { icon: keyof typeof Ionicons.glyphMap; bg: string; tint: string }
> = {
  cash:        { icon: "cash-outline",             bg: "#FEF3C7", tint: "#D97706" },
  bank:        { icon: "card-outline",             bg: "#DBEAFE", tint: "#2563EB" },
  credit_card: { icon: "card",                     bg: "#F3E8FF", tint: "#7C3AED" },
  e_wallet:    { icon: "phone-portrait-outline",   bg: "#D1FAE5", tint: "#059669" },
};

function getAccountStyle(type: string) {
  return ACCOUNT_STYLES[type] ?? ACCOUNT_STYLES.cash;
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

// ─── sub-components ───────────────────────────────────────────────────────────

function Skeleton({ w, h, style }: { w?: number | string; h: number; style?: object }) {
  return (
    <View style={[{ width: w, height: h, borderRadius: radius.sm, backgroundColor: "rgba(0,0,0,0.08)" }, style]} />
  );
}

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={s.sectionHeader}>
      <Text style={s.sectionTitle}>{title}</Text>
      {actionLabel && (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={s.sectionAction}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

function AccountCard({ account, onSync }: { account: Account; onSync?: () => void }) {
  const { icon, bg, tint } = getAccountStyle(account.type);
  return (
    <Pressable style={({ pressed }) => [s.accountCard, pressed && s.pressed]}>
      {account.bankConnectionId && onSync && (
        <Pressable onPress={onSync} style={s.syncIconBtn} hitSlop={8}>
          <Ionicons name="sync-outline" size={13} color={colors.primary} />
        </Pressable>
      )}
      <View style={[s.accountIconBox, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={tint} />
      </View>
      <Text style={s.accountName} numberOfLines={2}>{account.name}</Text>
      <Text style={s.accountBalance}>{formatVND(account.balance)}</Text>
    </Pressable>
  );
}

function AccountCardSkeleton() {
  return (
    <View style={s.accountCard}>
      <Skeleton w={40} h={40} style={{ borderRadius: radius.md, marginBottom: spacing.sm }} />
      <Skeleton w={80} h={12} style={{ marginBottom: 6 }} />
      <Skeleton w={60} h={14} />
    </View>
  );
}

function TransactionItem({ tx, account }: { tx: Transaction; account?: Account }) {
  return (
    <Pressable
      style={({ pressed }) => [s.txItem, pressed && s.pressed]}
      onPress={() =>
        router.push({
          pathname: "/(app)/edit-transaction",
          params: { tx: JSON.stringify(tx) },
        })
      }
    >
      <View style={[s.txIconBox, { backgroundColor: txIconBg(tx.type) }]}>
        <Text style={s.txEmoji}>{tx.category?.icon ?? "💸"}</Text>
      </View>
      <View style={s.txInfo}>
        <Text style={s.txCategory}>{tx.category?.name ?? "Khác"}</Text>
        {tx.note ? (
          <Text style={s.txNote} numberOfLines={1}>{tx.note}</Text>
        ) : null}
        {account ? (
          <View style={s.txAccountTag}>
            <Ionicons
              name={getAccountStyle(account.type).icon}
              size={10}
              color={colors.textMuted}
            />
            <Text style={s.txAccountName} numberOfLines={1}>{account.name}</Text>
          </View>
        ) : null}
      </View>
      <View style={s.txRight}>
        <Text style={[s.txAmount, { color: txAmountColor(tx.type) }]}>
          {txPrefix(tx.type)}{formatVND(tx.amount)}
        </Text>
        <Text style={s.txDate}>{formatDate(tx.date)}</Text>
      </View>
    </Pressable>
  );
}

function TransactionItemSkeleton() {
  return (
    <View style={s.txItem}>
      <Skeleton w={44} h={44} style={{ borderRadius: radius.md }} />
      <View style={[s.txInfo, { gap: 6 }]}>
        <Skeleton w={80} h={13} />
        <Skeleton w={120} h={11} />
      </View>
      <View style={[s.txRight, { gap: 6 }]}>
        <Skeleton w={70} h={13} />
        <Skeleton w={30} h={11} />
      </View>
    </View>
  );
}

// ─── main screen ─────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const user = useAuthStore((s) => s.user);

  const now = new Date();
  const { from, to } = getMonthRange(now);

  const { data: accounts, isLoading: loadingAccounts, refetch: refetchAccounts } = useAccounts();
  const { data: txResponse, isLoading: loadingTx, refetch: refetchTx } = useTransactions({ limit: 5 });
  const { data: cashFlow, isLoading: loadingStats, refetch: refetchStats } = useCashFlow({ from, to, groupBy: "month" });
  const logoutMutation = useLogout();
  const syncMutation = useSyncBankConnection();

  const todayStr = now.toISOString().slice(0, 10);
  const weekAgoStr = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [syncConnId, setSyncConnId] = useState<string | null>(null);
  const [syncFrom, setSyncFrom] = useState(weekAgoStr);
  const [syncTo, setSyncTo] = useState(todayStr);

  const openSyncModal = useCallback((connectionId: string) => {
    setSyncFrom(weekAgoStr);
    setSyncTo(todayStr);
    setSyncConnId(connectionId);
  }, [weekAgoStr, todayStr]);

  const closeSyncModal = useCallback(() => setSyncConnId(null), []);

  function handleSync() {
    if (!syncConnId) return;
    syncMutation.mutate(
      { id: syncConnId, fromDate: syncFrom || undefined, toDate: syncTo || undefined },
      {
        onSuccess: () => {
          closeSyncModal();
          Alert.alert("Thành công", "Đã đồng bộ giao dịch");
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Đồng bộ thất bại";
          Alert.alert("Lỗi", msg);
        },
      },
    );
  }

  function handleAvatarPress() {
    Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất?", [
      { text: "Huỷ", style: "cancel" },
      { text: "Đăng xuất", style: "destructive", onPress: () => logoutMutation.mutate() },
    ]);
  }

  const isRefreshing = loadingAccounts || loadingTx || loadingStats;

  function onRefresh() {
    refetchAccounts();
    refetchTx();
    refetchStats();
  }

  const accountMap = useMemo(
    () => Object.fromEntries((accounts ?? []).map((a) => [a.id, a])),
    [accounts]
  );

  const totalBalance = accounts?.reduce(
    (sum, a) => sum + parseFloat(a.balance),
    0
  ) ?? 0;

  const monthStats = cashFlow?.[0] ?? { income: 0, expense: 0 };
  const recentTx = txResponse?.data ?? [];

  const displayName = user?.orgName ?? user?.email ?? "Bạn";

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* ── Sync Modal ── */}
      <Modal visible={syncConnId !== null} transparent animationType="slide" onRequestClose={closeSyncModal}>
        <Pressable style={s.modalOverlay} onPress={closeSyncModal} />
        <View style={s.syncSheet}>
          <View style={s.syncHandle} />
          <Text style={s.syncTitle}>Đồng bộ giao dịch ngân hàng</Text>
          <Text style={s.syncHint}>Chọn khoảng thời gian cần lấy dữ liệu</Text>

          <View style={s.syncRow}>
            <Text style={s.syncLabel}>Từ ngày</Text>
            <TextInput
              style={s.syncInput}
              value={syncFrom}
              onChangeText={setSyncFrom}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textMuted}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          </View>

          <View style={s.syncRow}>
            <Text style={s.syncLabel}>Đến ngày</Text>
            <TextInput
              style={s.syncInput}
              value={syncTo}
              onChangeText={setSyncTo}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textMuted}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          </View>

          <Pressable
            onPress={handleSync}
            disabled={syncMutation.isPending}
            style={({ pressed }) => [s.syncSubmitBtn, pressed && { opacity: 0.85 }, syncMutation.isPending && { opacity: 0.6 }]}
          >
            <Ionicons name="sync-outline" size={16} color={colors.textInverse} />
            <Text style={s.syncSubmitTxt}>
              {syncMutation.isPending ? "Đang đồng bộ..." : "Đồng bộ ngay"}
            </Text>
          </Pressable>
        </View>
      </Modal>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            <Text style={s.greeting}>Xin chào,</Text>
            <Text style={s.displayName} numberOfLines={1}>{displayName}</Text>
          </View>
          <Pressable onPress={handleAvatarPress} style={({ pressed }) => [s.avatarBox, pressed && s.pressed]}>
            <Text style={s.avatarText}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </Pressable>
        </View>

        {/* ── Balance Card ── */}
        <View style={s.balanceCard}>
          {/* decorative circles */}
          <View style={s.decorCircle1} />
          <View style={s.decorCircle2} />

          <Text style={s.balanceLabel}>Tổng số dư</Text>
          {loadingAccounts ? (
            <Skeleton w="60%" h={38} style={{ backgroundColor: "rgba(255,255,255,0.2)", marginVertical: 4 }} />
          ) : (
            <Text style={s.balanceAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatVND(totalBalance)}
            </Text>
          )}

          <View style={s.cardDivider} />

          <View style={s.statsRow}>
            <View style={s.statItem}>
              <View style={s.statLabelRow}>
                <Ionicons name="arrow-up-circle" size={15} color={colors.income} />
                <Text style={s.statLabel}>Thu tháng này</Text>
              </View>
              {loadingStats ? (
                <Skeleton w={80} h={16} style={{ backgroundColor: "rgba(255,255,255,0.2)" }} />
              ) : (
                <Text style={[s.statAmount, { color: colors.income }]}>
                  {formatVND(monthStats.income)}
                </Text>
              )}
            </View>

            <View style={s.statDivider} />

            <View style={s.statItem}>
              <View style={s.statLabelRow}>
                <Ionicons name="arrow-down-circle" size={15} color={colors.expense} />
                <Text style={s.statLabel}>Chi tháng này</Text>
              </View>
              {loadingStats ? (
                <Skeleton w={80} h={16} style={{ backgroundColor: "rgba(255,255,255,0.2)" }} />
              ) : (
                <Text style={[s.statAmount, { color: colors.expense }]}>
                  {formatVND(monthStats.expense)}
                </Text>
              )}
            </View>
          </View>

          <Text style={s.cardMonthLabel}>{formatMonthYear(now)}</Text>
        </View>

        {/* ── Accounts ── */}
        <View style={s.section}>
          <SectionHeader
            title="Ví của tôi"
            actionLabel="Quản lý"
            onAction={() => router.push("/(app)/accounts")}
          />
          {loadingAccounts ? (
            <FlatList
              data={[1, 2, 3]}
              horizontal
              scrollEnabled={false}
              keyExtractor={(i) => String(i)}
              renderItem={() => <AccountCardSkeleton />}
              contentContainerStyle={s.accountList}
              showsHorizontalScrollIndicator={false}
            />
          ) : accounts && accounts.length > 0 ? (
            <FlatList
              data={accounts}
              horizontal
              keyExtractor={(a) => a.id}
              renderItem={({ item }) => (
                <AccountCard
                  account={item}
                  onSync={item.bankConnectionId ? () => openSyncModal(item.bankConnectionId!) : undefined}
                />
              )}
              
            />
          ) : (
            <Pressable style={[s.emptyAccounts]}>
              <Ionicons name="wallet-outline" size={28} color={colors.textMuted} />
              <Text style={s.emptyText}>Chưa có ví nào. Tạo ví đầu tiên!</Text>
            </Pressable>
          )}
        </View>

        {/* ── Recent Transactions ── */}
        <View style={s.section}>
          <SectionHeader
            title="Giao dịch gần đây"
          />
          <View style={s.txCard}>
            {loadingTx ? (
              <>
                <TransactionItemSkeleton />
                <View style={s.txDivider} />
                <TransactionItemSkeleton />
                <View style={s.txDivider} />
                <TransactionItemSkeleton />
              </>
            ) : recentTx.length > 0 ? (
              recentTx.map((tx, i) => (
                <View key={tx.id}>
                  <TransactionItem tx={tx} account={accountMap[tx.accountId]} />
                  {i < recentTx.length - 1 && <View style={s.txDivider} />}
                </View>
              ))
            ) : (
              <View style={s.emptyTx}>
                <Ionicons name="receipt-outline" size={28} color={colors.textMuted} />
                <Text style={s.emptyText}>Chưa có giao dịch nào</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
  },
  greeting: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: fontWeight.regular },
  displayName: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.textPrimary, maxWidth: 220 },
  avatarBox: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.textInverse },

  // Balance Card
  balanceCard: {
    marginHorizontal: spacing.md,
    marginTop: -spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: spacing.lg,
    overflow: "hidden",
    ...shadow.lg,
  },
  decorCircle1: {
    position: "absolute", top: -40, right: -40,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  decorCircle2: {
    position: "absolute", bottom: -20, right: 40,
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  balanceLabel: { fontSize: fontSize.sm, color: "rgba(255,255,255,0.65)", marginBottom: 4 },
  balanceAmount: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, color: colors.textInverse, marginBottom: spacing.md },
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.2)", marginBottom: spacing.md },
  statsRow: { flexDirection: "row", alignItems: "flex-start" },
  statItem: { flex: 1, gap: 4 },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: { fontSize: fontSize.xs, color: "rgba(255,255,255,0.65)" },
  statAmount: { fontSize: fontSize.base, fontWeight: fontWeight.semibold },
  statDivider: { width: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.2)", marginHorizontal: spacing.md, alignSelf: "stretch" },
  cardMonthLabel: { fontSize: fontSize.xs, color: "rgba(255,255,255,0.45)", marginTop: spacing.sm, textAlign: "right" },

  // Section
  section: { marginTop: spacing.lg, paddingHorizontal: spacing.md },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  sectionTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  sectionAction: { fontSize: fontSize.sm, color: colors.primary, fontWeight: fontWeight.medium },

  // Account cards
  accountList: { gap: spacing.sm, paddingRight: spacing.xs },
  accountCard: {
    width: 130, minHeight: 110,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    justifyContent: "space-between",
    ...shadow.sm,
  },
  accountIconBox: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  accountName: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textPrimary, flex: 1 },
  accountBalance: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.primary, marginTop: 4 },
  addAccountCard: {
    width: 100, minHeight: 110,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  addAccountText: { fontSize: fontSize.xs, fontWeight: fontWeight.medium, color: colors.primary },
  emptyAccounts: {
    height: 80, backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg, alignItems: "center",
    justifyContent: "center", flexDirection: "row", gap: spacing.sm,
  },

  // Transaction
  txCard: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden", ...shadow.sm },
  txItem: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, minHeight: 60 },
  txIconBox: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  txEmoji: { fontSize: 22 },
  txInfo: { flex: 1, gap: 2 },
  txCategory: { fontSize: fontSize.base, fontWeight: fontWeight.medium, color: colors.textPrimary },
  txNote: { fontSize: fontSize.xs, color: colors.textSecondary },
  txAccountTag: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 },
  txAccountName: { fontSize: fontSize.xs, color: colors.textMuted, flex: 1 },
  txRight: { alignItems: "flex-end", gap: 2 },
  txAmount: { fontSize: fontSize.base, fontWeight: fontWeight.semibold },
  txDate: { fontSize: fontSize.xs, color: colors.textMuted },
  txDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderLight, marginLeft: 60 + spacing.sm + spacing.md },
  emptyTx: { alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.sm },

  emptyText: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: "center" },
  pressed: { opacity: 0.75 },

  // Sync icon on account card
  syncIconBtn: {
    position: "absolute",
    top: spacing.xs,
    right: spacing.xs,
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },

  // Sync modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  syncSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  syncHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.theme,
    alignSelf: "center",
    marginBottom: spacing.xs,
  },
  syncTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  syncHint: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: -spacing.xs,
  },
  syncRow: {
    gap: spacing.xs,
  },
  syncLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  syncInput: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceAlt,
  },
  syncSubmitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  syncSubmitTxt: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textInverse,
  },
});
