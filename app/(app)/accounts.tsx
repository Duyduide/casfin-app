import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import apiClient from "@/src/api/client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, useEffect } from "react";
import {
  useAccounts,
  type Account,
} from "@/src/hooks/queries/use-account-queries";
import {
  useBankConnections,
  type BankConnection,
} from "@/src/hooks/queries/use-bank-connection-queries";
import {
  useCreateAccount,
  useUpdateAccount,
  useDeleteAccount,
} from "@/src/hooks/mutations/use-account-mutations";
import {
  useStartBankLink,
  useSyncBankConnection,
} from "@/src/hooks/mutations/use-bank-connection-mutations";
import {
  colors,
  fontSize,
  fontWeight,
  radius,
  shadow,
  spacing,
} from "@/src/theme";
import { formatVND } from "@/src/utils/format";

// ─── constants ────────────────────────────────────────────────────────────────

const ACCOUNT_META: Record<
  string,
  {
    icon: keyof typeof Ionicons.glyphMap;
    bg: string;
    tint: string;
    label: string;
  }
> = {
  cash: {
    icon: "cash-outline",
    bg: "#FEF3C7",
    tint: "#D97706",
    label: "Tiền mặt",
  },
  bank: {
    icon: "card-outline",
    bg: "#DBEAFE",
    tint: "#2563EB",
    label: "Tài khoản ngân hàng",
  },
  credit_card: {
    icon: "card",
    bg: "#F3E8FF",
    tint: "#7C3AED",
    label: "Thẻ tín dụng",
  },
  e_wallet: {
    icon: "phone-portrait-outline",
    bg: "#D1FAE5",
    tint: "#059669",
    label: "Ví điện tử",
  },
};

const MANUAL_TYPES: Array<{
  key: "cash" | "credit_card" | "e_wallet";
  label: string;
}> = [
  { key: "cash", label: "Tiền mặt" },
  { key: "credit_card", label: "Thẻ tín dụng" },
  { key: "e_wallet", label: "Ví điện tử" },
];

function getAccountMeta(type: string) {
  return ACCOUNT_META[type] ?? ACCOUNT_META.cash;
}

function formatLastSync(iso: string | null): string {
  if (!iso) return "Chưa đồng bộ";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ─── shared skeleton ──────────────────────────────────────────────────────────

function Skeleton({
  w,
  h,
  style,
}: {
  w?: number | string;
  h: number;
  style?: object;
}) {
  return (
    <View
      style={[
        {
          width: w,
          height: h,
          borderRadius: radius.sm,
          backgroundColor: "rgba(0,0,0,0.08)",
        },
        style,
      ]}
    />
  );
}

// ─── section header ───────────────────────────────────────────────────────────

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
    <View style={s.sectionHeaderRow}>
      <Text style={s.sectionTitle}>{title}</Text>
      {actionLabel && (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [pressed && { opacity: 0.6 }]}
        >
          <Text style={s.sectionAction}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

// ─── account form modal (add + edit) ─────────────────────────────────────────

function AccountFormModal({
  visible,
  account,
  onClose,
}: {
  visible: boolean;
  account: Account | null;
  onClose: () => void;
}) {
  const isEdit = account !== null;

  const [name, setName] = useState("");
  const [type, setType] = useState<"cash" | "credit_card" | "e_wallet">(
    "cash"
  );
  const [balance, setBalance] = useState("0");

  const { mutateAsync: createAccount, isPending: isCreating } =
    useCreateAccount();
  const { mutateAsync: updateAccount, isPending: isUpdating } =
    useUpdateAccount();

  useEffect(() => {
    if (visible) {
      setName(account?.name ?? "");
      setBalance(
        account ? String(Math.round(parseFloat(account.balance))) : "0"
      );
      if (!isEdit) setType("cash");
    }
  }, [visible, account]);

  async function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Lỗi", "Vui lòng nhập tên ví");
      return;
    }
    const amt = parseInt(balance.replace(/[^0-9]/g, ""), 10) || 0;
    try {
      if (isEdit && account) {
        await updateAccount({ id: account.id, name: trimmed, balance: amt });
      } else {
        await createAccount({ name: trimmed, type, balance: amt });
      }
      onClose();
    } catch {
      Alert.alert("Lỗi", `Không thể ${isEdit ? "cập nhật" : "tạo"} ví`);
    }
  }

  const isPending = isCreating || isUpdating;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1 }}>
        <Pressable style={s.overlay} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.sheet}>
            <View style={s.handle} />
            <Text style={s.sheetTitle}>
              {isEdit ? "Sửa ví" : "Thêm ví mới"}
            </Text>

            {/* Type selector — only in add mode */}
            {!isEdit && (
              <View style={s.typeRow}>
                {MANUAL_TYPES.map((t) => {
                  const meta = ACCOUNT_META[t.key];
                  const selected = type === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      style={[
                        s.typeChip,
                        selected && {
                          borderColor: meta.tint,
                          backgroundColor: meta.bg,
                        },
                      ]}
                      onPress={() => setType(t.key)}
                    >
                      <Ionicons
                        name={meta.icon}
                        size={15}
                        color={selected ? meta.tint : colors.textMuted}
                      />
                      <Text
                        style={[
                          s.typeChipText,
                          selected && { color: meta.tint, fontWeight: fontWeight.semibold },
                        ]}
                      >
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Name */}
            <Text style={s.fieldLabel}>Tên ví</Text>
            <TextInput
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="VD: Ví tiền mặt, MoMo..."
              placeholderTextColor={colors.textMuted}
              maxLength={50}
              returnKeyType="next"
            />

            {/* Balance */}
            <Text style={s.fieldLabel}>
              Số dư {isEdit ? "hiện tại" : "ban đầu"}
            </Text>
            <TextInput
              style={s.input}
              value={balance}
              onChangeText={(v) => setBalance(v.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />

            {/* Submit */}
            <Pressable
              style={[
                s.submitBtn,
                (isPending || !name.trim()) && s.submitBtnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={isPending || !name.trim()}
            >
              {isPending ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <Text style={s.submitBtnText}>
                  {isEdit ? "Lưu thay đổi" : "Tạo ví"}
                </Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}


// ─── manual account row ───────────────────────────────────────────────────────

function ManualAccountRow({
  account,
  isLast,
  onEdit,
  onDelete,
}: {
  account: Account;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { icon, bg, tint, label } = getAccountMeta(account.type);
  return (
    <>
      <View style={s.accountRow}>
        <View style={[s.accountIconBox, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={20} color={tint} />
        </View>
        <View style={s.accountInfo}>
          <Text style={s.accountName} numberOfLines={1}>
            {account.name}
          </Text>
          <Text style={s.accountTypeLabel}>{label}</Text>
        </View>
        <Text style={s.accountBalance}>{formatVND(account.balance)}</Text>
        <View style={s.rowActions}>
          <Pressable
            onPress={onEdit}
            hitSlop={8}
            style={({ pressed }) => [pressed && { opacity: 0.5 }]}
          >
            <Ionicons name="pencil-outline" size={16} color={colors.textMuted} />
          </Pressable>
          <Pressable
            onPress={onDelete}
            hitSlop={8}
            style={({ pressed }) => [pressed && { opacity: 0.5 }]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </Pressable>
        </View>
      </View>
      {!isLast && <View style={s.rowDivider} />}
    </>
  );
}

function ManualAccountSkeleton({ isLast }: { isLast: boolean }) {
  return (
    <>
      <View style={s.accountRow}>
        <Skeleton w={40} h={40} style={{ borderRadius: radius.md }} />
        <View style={[s.accountInfo, { gap: 6 }]}>
          <Skeleton w={120} h={13} />
          <Skeleton w={72} h={11} />
        </View>
        <Skeleton w={80} h={14} />
      </View>
      {!isLast && <View style={s.rowDivider} />}
    </>
  );
}

// ─── sync button (self-contained loading + date range modal) ─────────────────

function SyncButton({ connectionId }: { connectionId: string }) {
  const { mutateAsync: syncBank, isPending } = useSyncBankConnection();
  const [modalVisible, setModalVisible] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgoStr = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const [fromDate, setFromDate] = useState(weekAgoStr);
  const [toDate, setToDate] = useState(todayStr);

  function openModal() {
    setFromDate(weekAgoStr);
    setToDate(todayStr);
    setModalVisible(true);
  }

  async function handleSync() {
    setModalVisible(false);
    try {
      await syncBank({
        id: connectionId,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      Alert.alert("Thành công", "Đồng bộ giao dịch thành công!");
    } catch (e: any) {
      Alert.alert(
        "Thông báo",
        e?.response?.data?.message ?? "Đồng bộ thất bại"
      );
    }
  }

  return (
    <>
      <Pressable
        onPress={openModal}
        disabled={isPending}
        hitSlop={8}
        style={({ pressed }) => [s.syncBtn, pressed && { opacity: 0.6 }]}
      >
        {isPending ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons name="sync-outline" size={16} color={colors.primary} />
        )}
      </Pressable>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={s.syncModalOuter}>
          <Pressable style={s.overlay} onPress={() => setModalVisible(false)} />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={s.sheet}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Đồng bộ giao dịch</Text>
              <Text style={s.syncHint}>
                Chọn khoảng thời gian cần lấy dữ liệu (YYYY-MM-DD)
              </Text>

              <View style={s.syncDateRow}>
                <View style={s.syncDateField}>
                  <Text style={s.fieldLabel}>Từ ngày</Text>
                  <TextInput
                    style={s.input}
                    value={fromDate}
                    onChangeText={setFromDate}
                    placeholder="2026-01-01"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                </View>
                <View style={s.syncDateSep} />
                <View style={s.syncDateField}>
                  <Text style={s.fieldLabel}>Đến ngày</Text>
                  <TextInput
                    style={s.input}
                    value={toDate}
                    onChangeText={setToDate}
                    placeholder="2026-06-18"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleSync}
                  />
                </View>
              </View>

              <Pressable style={s.submitBtn} onPress={handleSync}>
                <Text style={s.submitBtnText}>Đồng bộ</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

// ─── bank connection card ─────────────────────────────────────────────────────

function BankConnectionCard({ connection }: { connection: BankConnection }) {
  return (
    <View style={s.bankCard}>
      <View style={s.bankHeader}>
        <Image
          source={{ uri: connection.bankLogoUrl }}
          style={s.bankLogo}
          resizeMode="contain"
        />
        <View style={s.bankInfo}>
          <Text style={s.bankName}>{connection.bankName}</Text>
          <View style={s.syncRow}>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} />
            <Text style={s.syncLabel}>
              {formatLastSync(connection.lastSyncedAt)}
            </Text>
          </View>
        </View>
        <SyncButton connectionId={connection.id} />
      </View>

      {connection.accounts.length > 0 && (
        <>
          <View style={s.bankDivider} />
          {connection.accounts.map((acc, i) => (
            <View key={acc.id}>
              <View style={s.subAccountRow}>
                <View style={s.subAccountLeft}>
                  <Text style={s.subAccountNumber}>
                    {acc.accountNumber ?? acc.name}
                  </Text>
                  {acc.accountHolderName ? (
                    <Text style={s.subAccountHolder} numberOfLines={1}>
                      {acc.accountHolderName}
                    </Text>
                  ) : null}
                </View>
                <Text style={s.subAccountBalance}>
                  {formatVND(acc.balance)}
                </Text>
              </View>
              {i < connection.accounts.length - 1 && (
                <View style={s.rowDivider} />
              )}
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function BankConnectionSkeleton() {
  return (
    <View style={s.bankCard}>
      <View style={s.bankHeader}>
        <Skeleton w={40} h={40} style={{ borderRadius: radius.md }} />
        <View style={[s.bankInfo, { gap: 6 }]}>
          <Skeleton w={130} h={14} />
          <Skeleton w={90} h={11} />
        </View>
      </View>
      <View style={s.bankDivider} />
      <View style={s.subAccountRow}>
        <Skeleton w={110} h={13} />
        <Skeleton w={90} h={13} />
      </View>
    </View>
  );
}

function EmptyState({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  return (
    <View style={s.emptyState}>
      <Ionicons name={icon} size={28} color={colors.textMuted} />
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

// ─── screen ───────────────────────────────────────────────────────────────────

export default function AccountsScreen() {
  const {
    data: accounts,
    isLoading: loadingAccounts,
    refetch: refetchAccounts,
  } = useAccounts();

  const {
    data: bankConnections,
    isLoading: loadingBank,
    refetch: refetchBank,
  } = useBankConnections();

  const { mutateAsync: deleteAccount } = useDeleteAccount();
  const { mutateAsync: startBankLink, isPending: isLinking } =
    useStartBankLink();

  const [formVisible, setFormVisible] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const manualAccounts =
    accounts?.filter((a) => a.bankConnectionId === null) ?? [];

  async function onRefresh() {
    await Promise.all([refetchAccounts(), refetchBank()]);
  }

  function openAdd() {
    setEditingAccount(null);
    setFormVisible(true);
  }

  function openEdit(account: Account) {
    setEditingAccount(account);
    setFormVisible(true);
  }

  function closeForm() {
    setFormVisible(false);
    setEditingAccount(null);
  }

  function confirmDelete(account: Account) {
    Alert.alert("Xóa ví?", `Xóa "${account.name}"?`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: () =>
          deleteAccount(account.id).catch(() =>
            Alert.alert("Lỗi", "Không thể xóa ví")
          ),
      },
    ]);
  }

  async function handleLinkBank() {
    try {
      // ── Bước 1: Lấy linkUrl từ backend ───────────────────────────────────
      const { linkUrl } = await startBankLink();
      console.log("[BankLink] Step 1 — linkUrl:", linkUrl);
      try {
        const redirectUri = decodeURIComponent(
          linkUrl.split("redirectUri=")[1]?.split("&")[0] ?? "not found"
        );
        console.log("[BankLink] redirectUri in linkUrl:", redirectUri);
      } catch {
        // ignore parse error
      }

      // ── Bước 2: Mở CasLink trong in-app browser ───────────────────────────
      console.log("[BankLink] Step 2 — opening CasLink...");
      const result = await WebBrowser.openAuthSessionAsync(linkUrl, "myapp://");
      console.log("[BankLink] Step 2 done — result type:", result.type);
      if (result.type === "success") {
        console.log("[BankLink] result.url:", result.url);
      }

      if (result.type === "success" || result.type === "dismiss") {
        // ── Bước 3+4: Nếu backend gửi lại publicToken qua error redirect
        //    (session mismatch trên Android) → gọi lại callback qua apiClient
        //    vì apiClient mang đúng session cookie có bankLinkToken ──────────
        if (result.type === "success") {
          try {
            const parsedUrl = new URL(result.url);
            const publicToken = parsedUrl.searchParams.get("publicToken");
            const errorMsg = parsedUrl.searchParams.get("error");
            console.log("[BankLink] publicToken from result URL:", publicToken ? publicToken.slice(0, 8) + "..." : null);
            console.log("[BankLink] error from result URL:", errorMsg);

            if (publicToken) {
              console.log("[BankLink] Step 3+4 — calling /bank-connections/callback via apiClient...");
              await apiClient
                .get(`/bank-connections/callback?publicToken=${encodeURIComponent(publicToken)}`, {
                  maxRedirects: 0,
                })
                .then((res) => {
                  console.log("[BankLink] Callback success — status:", res.status);
                })
                .catch((err) => {
                  // Backend redirect về myapp:// sau khi tạo xong tài khoản.
                  // axios không follow được myapp:// → throw error, nhưng bank đã được tạo.
                  const status = err?.response?.status;
                  const location = err?.response?.headers?.location ?? "";
                  console.log(
                    "[BankLink] Callback redirect/network —",
                    status ? `HTTP ${status} → ${location}` : err?.message
                  );
                });
            }
          } catch (parseErr) {
            console.error("[BankLink] Failed to parse result.url:", parseErr);
          }
        }

        console.log("[BankLink] Refetching bank connections and accounts...");
        refetchBank();
        refetchAccounts();
      }
    } catch (err) {
      console.error("[BankLink] Unhandled error:", err);
      Alert.alert("Lỗi", "Không thể bắt đầu liên kết ngân hàng");
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* Header */}
      <View style={s.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [s.backBtn, pressed && s.pressed]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={s.headerTitle}>Ví & Tài khoản</Text>
        <View style={s.headerRight} />
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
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
        {/* ── Section A: Ví thủ công ── */}
        <View style={s.section}>
          <SectionHeader
            title="Ví thủ công"
            actionLabel="+ Thêm"
            onAction={openAdd}
          />
          <View style={s.card}>
            {loadingAccounts ? (
              <>
                <ManualAccountSkeleton isLast={false} />
                <ManualAccountSkeleton isLast={false} />
                <ManualAccountSkeleton isLast />
              </>
            ) : manualAccounts.length > 0 ? (
              manualAccounts.map((account, i) => (
                <ManualAccountRow
                  key={account.id}
                  account={account}
                  isLast={i === manualAccounts.length - 1}
                  onEdit={() => openEdit(account)}
                  onDelete={() => confirmDelete(account)}
                />
              ))
            ) : (
              <EmptyState
                icon="wallet-outline"
                text="Chưa có ví thủ công nào"
              />
            )}
          </View>
        </View>

        {/* ── Section B: Ngân hàng liên kết ── */}
        <View style={s.section}>
          <SectionHeader title="Ngân hàng liên kết" />
          {loadingBank ? (
            <View style={s.bankList}>
              <BankConnectionSkeleton />
              <BankConnectionSkeleton />
            </View>
          ) : bankConnections && bankConnections.length > 0 ? (
            <View style={s.bankList}>
              {bankConnections.map((conn) => (
                <BankConnectionCard key={conn.id} connection={conn} />
              ))}
            </View>
          ) : (
            <View style={s.card}>
              <EmptyState
                icon="link-outline"
                text="Chưa có ngân hàng nào được liên kết"
              />
            </View>
          )}

          {/* Link bank CTA */}
          <Pressable
            style={({ pressed }) => [
              s.linkBankBtn,
              (isLinking || pressed) && { opacity: 0.75 },
            ]}
            onPress={handleLinkBank}
            disabled={isLinking}
          >
            {isLinking ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <Ionicons name="link-outline" size={18} color={colors.surface} />
            )}
            <Text style={s.linkBankText}>Liên kết ngân hàng mới</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Account form modal (add + edit) */}
      <AccountFormModal
        visible={formVisible}
        account={editingAccount}
        onClose={closeForm}
      />

    </SafeAreaView>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingBottom: spacing.xxl },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: spacing.xs },
  headerTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  headerRight: { width: 32 },

  // Section
  section: { marginTop: spacing.lg, paddingHorizontal: spacing.md },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionAction: {
    fontSize: fontSize.sm,
    color: colors.primary,
    fontWeight: fontWeight.medium,
  },

  // Card container
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.sm,
  },

  // Manual account row
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    minHeight: 60,
  },
  accountIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  accountInfo: { flex: 1, gap: 2 },
  accountName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  accountTypeLabel: { fontSize: fontSize.xs, color: colors.textMuted },
  accountBalance: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
    flexShrink: 0,
  },
  rowActions: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
    flexShrink: 0,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderLight,
    marginLeft: spacing.md + 40 + spacing.sm,
  },

  // Bank connection
  bankList: { gap: spacing.sm },
  bankCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.sm,
  },
  bankHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  bankLogo: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  bankInfo: { flex: 1, gap: 2 },
  bankName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  syncRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  syncLabel: { fontSize: fontSize.xs, color: colors.textMuted },
  syncBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  bankDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },

  // Sub-account
  subAccountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 48,
  },
  subAccountLeft: { flex: 1, gap: 2, marginRight: spacing.md },
  subAccountNumber: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  subAccountHolder: { fontSize: fontSize.xs, color: colors.textMuted },
  subAccountBalance: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
  },

  // Link bank button
  linkBankBtn: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  linkBankText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.surface,
  },

  // Empty state
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.lg,
    minHeight: 72,
  },
  emptyText: { fontSize: fontSize.sm, color: colors.textMuted },

  // Modal / sheet
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },

  // Type selector
  typeRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  typeChip: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  typeChipText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: "center",
  },

  // Form fields
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },

  // Submit button
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.surface,
  },

  // Sync modal
  syncModalOuter: {
    flex: 1,
    justifyContent: "flex-end",
  },

  // Sync date range
  syncHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginBottom: spacing.lg,
    lineHeight: 18,
  },
  syncDateRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  syncDateField: { flex: 1 },
  syncDateSep: { width: spacing.sm },

  pressed: { opacity: 0.7 },

});
