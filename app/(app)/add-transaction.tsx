import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAccounts, type Account } from "@/src/hooks/queries/use-account-queries";
import { useCategories, type Category } from "@/src/hooks/queries/use-category-queries";
import {
  useCreateTransaction,
  useSuggestCategory,
  type BudgetAlert,
} from "@/src/hooks/mutations/use-transaction-mutations";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";
import { formatVND } from "@/src/utils/format";

// ─── types / constants ────────────────────────────────────────────────────────

type TxType = "expense" | "income" | "transfer";

const TYPE_CONFIG: Record<
  TxType,
  { label: string; color: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  expense: { label: "Chi tiêu", color: colors.expense, icon: "trending-down-outline" },
  income: { label: "Thu nhập", color: colors.income, icon: "trending-up-outline" },
  transfer: { label: "Chuyển tiền", color: colors.transfer, icon: "swap-horizontal-outline" },
};

const ACCOUNT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  cash: "cash-outline",
  bank: "card-outline",
  credit_card: "card",
  e_wallet: "phone-portrait-outline",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateDisplay(d: Date): string {
  const now = new Date();
  if (localDateStr(d) === localDateStr(now)) return "Hôm nay";
  if (localDateStr(d) === localDateStr(new Date(now.getTime() - 86_400_000)))
    return "Hôm qua";
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatAmountDisplay(raw: string): string {
  if (!raw) return "";
  const n = parseInt(raw, 10);
  if (isNaN(n)) return "";
  return n.toLocaleString("vi-VN");
}

// ─── AccountPickerModal ───────────────────────────────────────────────────────

function AccountPickerModal({
  visible,
  accounts,
  selectedId,
  excludeId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  accounts: Account[];
  selectedId: string;
  excludeId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const filtered = (excludeId ? accounts.filter((a) => a.id !== excludeId) : accounts).filter((a) => a.type !== "bank");

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={m.sheet}>
        <View style={m.handle} />
        <Text style={m.sheetTitle}>Chọn ví</Text>
        <ScrollView showsVerticalScrollIndicator={false}>
          {filtered.map((acc) => {
            const icon = ACCOUNT_ICONS[acc.type] ?? "wallet-outline";
            const selected = acc.id === selectedId;
            return (
              <Pressable
                key={acc.id}
                style={({ pressed }) => [m.accountRow, pressed && s.pressed, selected && m.accountRowSelected]}
                onPress={() => { onSelect(acc.id); onClose(); }}
              >
                <Ionicons
                  name={icon}
                  size={20}
                  color={selected ? colors.primary : colors.textSecondary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[m.accountName, selected && { color: colors.primary }]}>
                    {acc.name}
                  </Text>
                  <Text style={m.accountBalance}>{formatVND(acc.balance)}</Text>
                </View>
                {selected && (
                  <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                )}
              </Pressable>
            );
          })}
          {filtered.length === 0 && (
            <Text style={m.emptyText}>Không có ví nào khả dụng</Text>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── CategoryPickerModal ──────────────────────────────────────────────────────

function CategoryPickerModal({
  visible,
  categories,
  selectedId,
  suggestedId,
  isSuggesting,
  onSelect,
  onClose,
  onSuggest,
  canSuggest,
}: {
  visible: boolean;
  categories: Category[];
  selectedId: string;
  suggestedId?: string;
  isSuggesting: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onSuggest: () => void;
  canSuggest: boolean;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={[m.sheet, { maxHeight: "75%" }]}>
        <View style={m.handle} />
        <View style={m.sheetHeader}>
          <Text style={m.sheetTitle}>Danh mục</Text>
          <Pressable
            style={[m.aiBtn, (!canSuggest || isSuggesting) && m.aiBtnDisabled]}
            onPress={canSuggest && !isSuggesting ? onSuggest : undefined}
            hitSlop={6}
          >
            {isSuggesting ? (
              <ActivityIndicator size="small" color={colors.textInverse} />
            ) : (
              <>
                <Ionicons name="sparkles" size={14} color={colors.textInverse} />
                <Text style={m.aiBtnText}>AI gợi ý</Text>
              </>
            )}
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={m.catGrid}>
          {categories.map((cat) => {
            const selected = cat.id === selectedId;
            const suggested = cat.id === suggestedId && !selected;
            return (
              <Pressable
                key={cat.id}
                style={[
                  m.catItem,
                  selected && m.catItemSelected,
                  suggested && m.catItemSuggested,
                ]}
                onPress={() => { onSelect(cat.id); onClose(); }}
              >
                <Text style={m.catEmoji}>{cat.icon}</Text>
                <Text
                  style={[m.catName, selected && { color: colors.primary }]}
                  numberOfLines={2}
                >
                  {cat.name}
                </Text>
                {selected && (
                  <View style={m.catCheck}>
                    <Ionicons name="checkmark" size={10} color={colors.textInverse} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── BudgetAlertModal ─────────────────────────────────────────────────────────

function BudgetAlertBanner({
  alert,
  onDismiss,
}: {
  alert: BudgetAlert;
  onDismiss: () => void;
}) {
  return (
    <View style={s.budgetBanner}>
      <Ionicons name="warning-outline" size={20} color={colors.warning} />
      <View style={{ flex: 1 }}>
        <Text style={s.budgetBannerTitle}>Vượt hạn mức chi tiêu</Text>
        <Text style={s.budgetBannerSub}>
          Đã chi {formatVND(alert.usedAmount)} / {formatVND(alert.limitAmount)} — vượt{" "}
          {formatVND(alert.exceededBy)}
        </Text>
      </View>
      <Pressable onPress={onDismiss} hitSlop={8}>
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

// ─── main screen ──────────────────────────────────────────────────────────────

export default function AddTransactionScreen() {
  const [txType, setTxType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date());
  const [budgetAlert, setBudgetAlert] = useState<BudgetAlert | null>(null);
  const [savedSuccessfully, setSavedSuccessfully] = useState(false);
  const [suggestedCatId, setSuggestedCatId] = useState<string | undefined>();
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navTimeoutRef.current) clearTimeout(navTimeoutRef.current);
    };
  }, []);

  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [showToAccountPicker, setShowToAccountPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const { data: accounts = [] } = useAccounts();
  const catType = txType === "transfer" ? undefined : txType;
  const { data: categories = [] } = useCategories(catType);

  const createTx = useCreateTransaction();
  const suggestCat = useSuggestCategory();

  // Reset category when type changes
  const handleTypeChange = useCallback((t: TxType) => {
    setTxType(t);
    setCategoryId("");
    setSuggestedCatId(undefined);
  }, []);

  const parsedAmount = useMemo(() => {
    const n = parseInt(amount, 10);
    return isNaN(n) ? 0 : n;
  }, [amount]);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const selectedToAccount = accounts.find((a) => a.id === toAccountId);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const isValid =
    parsedAmount > 0 &&
    accountId !== "" &&
    (txType !== "transfer" || (toAccountId !== "" && toAccountId !== accountId));

  const typeColor = TYPE_CONFIG[txType].color;

  const handleAmountChange = useCallback((text: string) => {
    const digits = text.replace(/\D/g, "");
    setAmount(digits);
  }, []);

  const handleDateOffset = useCallback((offset: number) => {
    setDate((d) => {
      const next = new Date(d);
      next.setDate(next.getDate() + offset);
      return next;
    });
  }, []);

  const handleAISuggest = useCallback(async () => {
    if (!note || parsedAmount === 0) return;
    try {
      const result = await suggestCat.mutateAsync({
        description: note,
        amount: parsedAmount,
        type: txType === 'transfer' ? undefined : txType,
      });
      setSuggestedCatId(result.categoryId);
      setCategoryId(result.categoryId);
    } catch {
      // silent — user can still pick manually
    }
  }, [note, parsedAmount, suggestCat, txType]);

  const handleSubmit = useCallback(async () => {
    if (!isValid || savedSuccessfully) return;
    try {
      const result = await createTx.mutateAsync({
        type: txType,
        accountId,
        toAccountId: txType === "transfer" ? toAccountId : undefined,
        categoryId: categoryId || undefined,
        amount: parsedAmount,
        note: note.trim() || undefined,
        date: date.toISOString(),
      });
      setSavedSuccessfully(true);
      if (result.budgetAlert) {
        setBudgetAlert(result.budgetAlert);
        navTimeoutRef.current = setTimeout(() => router.back(), 2500);
      } else {
        navTimeoutRef.current = setTimeout(() => router.back(), 1200);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Có lỗi xảy ra, vui lòng thử lại";
      Alert.alert("Lỗi", msg);
    }
  }, [isValid, savedSuccessfully, txType, accountId, toAccountId, categoryId, parsedAmount, note, date, createTx]);

  const canSuggest = note.length > 0 && parsedAmount > 0 && txType !== "transfer";

  return (
    <SafeAreaView style={s.root} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        {/* ── Header ── */}
        <View style={s.header}>
          <Pressable
            style={({ pressed }) => [s.headerBtn, pressed && s.pressed]}
            onPress={() => router.back()}
            hitSlop={8}
          >
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={s.headerTitle}>Thêm giao dịch</Text>
          <View style={s.headerBtn} />
        </View>

        {/* ── Type tabs ── */}
        <View style={s.typeTabs}>
          {(["expense", "income", "transfer"] as TxType[]).map((t) => {
            const cfg = TYPE_CONFIG[t];
            const active = txType === t;
            return (
              <Pressable
                key={t}
                style={[s.typeTab, active && { backgroundColor: cfg.color, borderColor: cfg.color }]}
                onPress={() => handleTypeChange(t)}
              >
                <Ionicons name={cfg.icon} size={15} color={active ? colors.textInverse : colors.textMuted} />
                <Text style={[s.typeTabText, active && { color: colors.textInverse }]}>
                  {cfg.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Amount ── */}
          <View style={s.amountSection}>
            <Text style={[s.amountLabel, { color: typeColor }]}>
              {TYPE_CONFIG[txType].label}
            </Text>
            <View style={s.amountRow}>
              <TextInput
                style={[s.amountInput, { color: typeColor }]}
                value={formatAmountDisplay(amount)}
                onChangeText={handleAmountChange}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                selectTextOnFocus
              />
              <Text style={[s.amountCurrency, { color: typeColor }]}>₫</Text>
            </View>
          </View>

          {/* ── Budget alert banner ── */}
          {budgetAlert && (
            <BudgetAlertBanner
              alert={budgetAlert}
              onDismiss={() => { setBudgetAlert(null); router.back(); }}
            />
          )}

          {/* ── Form card ── */}
          <View style={s.formCard}>
            {/* Account */}
            <FormRow
              label="Ví"
              onPress={() => setShowAccountPicker(true)}
            >
              {selectedAccount ? (
                <View style={s.rowValueInner}>
                  <Ionicons
                    name={ACCOUNT_ICONS[selectedAccount.type] ?? "wallet-outline"}
                    size={16}
                    color={colors.textSecondary}
                  />
                  <Text style={s.rowValueText} numberOfLines={1}>
                    {selectedAccount.name}
                  </Text>
                </View>
              ) : (
                <Text style={s.rowPlaceholder}>Chọn ví</Text>
              )}
            </FormRow>

            {/* To Account (transfer only) */}
            {txType === "transfer" && (
              <FormRow
                label="Ví đích"
                onPress={() => setShowToAccountPicker(true)}
              >
                {selectedToAccount ? (
                  <View style={s.rowValueInner}>
                    <Ionicons
                      name={ACCOUNT_ICONS[selectedToAccount.type] ?? "wallet-outline"}
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text style={s.rowValueText} numberOfLines={1}>
                      {selectedToAccount.name}
                    </Text>
                  </View>
                ) : (
                  <Text style={s.rowPlaceholder}>Chọn ví nhận</Text>
                )}
              </FormRow>
            )}

            {/* Category (not for transfer) */}
            {txType !== "transfer" && (
              <FormRow
                label="Danh mục"
                onPress={() => setShowCategoryPicker(true)}
              >
                {selectedCategory ? (
                  <View style={s.rowValueInner}>
                    <Text style={{ fontSize: 16 }}>{selectedCategory.icon}</Text>
                    <Text style={s.rowValueText} numberOfLines={1}>
                      {selectedCategory.name}
                    </Text>
                  </View>
                ) : (
                  <Text style={s.rowPlaceholder}>Chọn danh mục</Text>
                )}
              </FormRow>
            )}

            {/* Date */}
            <FormRow label="Ngày">
              <View style={s.dateRow}>
                <Pressable onPress={() => handleDateOffset(-1)} hitSlop={8} style={s.pressed}>
                  <Ionicons name="chevron-back" size={18} color={colors.primary} />
                </Pressable>
                <Text style={s.dateText}>{formatDateDisplay(date)}</Text>
                <Pressable onPress={() => handleDateOffset(1)} hitSlop={8} style={s.pressed}>
                  <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                </Pressable>
              </View>
            </FormRow>

            {/* Note */}
            <FormRow label="Ghi chú" isLast>
              <TextInput
                style={s.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Thêm ghi chú..."
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                maxLength={200}
              />
            </FormRow>
          </View>

          {/* ── Submit ── */}
          <Pressable
            style={({ pressed }) => [
              s.submitBtn,
              savedSuccessfully ? s.submitBtnSuccess : { backgroundColor: typeColor },
              (!isValid || createTx.isPending) && !savedSuccessfully && s.submitBtnDisabled,
              pressed && !createTx.isPending && !savedSuccessfully && s.pressed,
            ]}
            onPress={handleSubmit}
            disabled={!isValid || createTx.isPending || savedSuccessfully}
          >
            {createTx.isPending ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : savedSuccessfully ? (
              <>
                <Ionicons name="checkmark-circle" size={20} color={colors.textInverse} />
                <Text style={s.submitText}>Đã tạo giao dịch thành công</Text>
              </>
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.textInverse} />
                <Text style={s.submitText}>Lưu giao dịch</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Pickers ── */}
      <AccountPickerModal
        visible={showAccountPicker}
        accounts={accounts}
        selectedId={accountId}
        onSelect={setAccountId}
        onClose={() => setShowAccountPicker(false)}
      />
      <AccountPickerModal
        visible={showToAccountPicker}
        accounts={accounts}
        selectedId={toAccountId}
        excludeId={accountId}
        onSelect={setToAccountId}
        onClose={() => setShowToAccountPicker(false)}
      />
      <CategoryPickerModal
        visible={showCategoryPicker}
        categories={categories}
        selectedId={categoryId}
        suggestedId={suggestedCatId}
        isSuggesting={suggestCat.isPending}
        onSelect={setCategoryId}
        onClose={() => setShowCategoryPicker(false)}
        onSuggest={handleAISuggest}
        canSuggest={canSuggest}
      />
    </SafeAreaView>
  );
}

// ─── FormRow (accepts label as string or ReactNode) ───────────────────────────

function FormRow({
  label,
  children,
  onPress,
  isLast = false,
}: {
  label: string | React.ReactNode;
  children: React.ReactNode;
  onPress?: () => void;
  isLast?: boolean;
}) {
  const content = (
    <View style={[s.formRow, isLast && { borderBottomWidth: 0 }]}>
      {typeof label === "string" ? (
        <Text style={s.formLabel}>{label}</Text>
      ) : (
        label
      )}
      <View style={s.formValue}>{children}</View>
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
    </View>
  );
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [pressed && s.pressed]}>
        {content}
      </Pressable>
    );
  }
  return content;
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },

  // Type tabs
  typeTabs: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  typeTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: spacing.sm - 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 36,
  },
  typeTabText: { fontSize: fontSize.xs + 1, fontWeight: fontWeight.medium, color: colors.textMuted },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },

  // Amount
  amountSection: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.xs,
    ...shadow.sm,
  },
  amountLabel: { fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  amountRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  amountInput: {
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    minWidth: 80,
    textAlign: "right",
    padding: 0,
  },
  amountCurrency: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, alignSelf: "flex-end", paddingBottom: 4 },

  // Budget banner
  budgetBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.warningLight,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  budgetBannerTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  budgetBannerSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },

  // Form card
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.sm,
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  formLabel: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary, width: 80 },
  formValue: { flex: 1 },
  rowValueInner: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  rowValueText: { fontSize: fontSize.base, color: colors.textPrimary, flex: 1 },
  rowPlaceholder: { fontSize: fontSize.base, color: colors.textMuted },

  // Date row
  dateRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dateText: { fontSize: fontSize.base, color: colors.textPrimary, fontWeight: fontWeight.medium },

  // Note input
  noteInput: {
    fontSize: fontSize.base,
    color: colors.textPrimary,
    padding: 0,
    minHeight: 22,
  },

  // Submit
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    minHeight: 52,
    ...shadow.md,
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnSuccess: { backgroundColor: colors.income },
  submitText: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textInverse },

  pressed: { opacity: 0.75 },
});

// ─── modal styles ─────────────────────────────────────────────────────────────

const m = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.xxl,
    maxHeight: "70%",
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },

  // AI button
  aiBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
    minHeight: 28,
  },
  aiBtnDisabled: { opacity: 0.4 },
  aiBtnText: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.textInverse },

  // Account rows
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 60,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  accountRowSelected: { backgroundColor: "#EEF1FB" },
  accountName: { fontSize: fontSize.base, fontWeight: fontWeight.medium, color: colors.textPrimary },
  accountBalance: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  emptyText: {
    textAlign: "center",
    color: colors.textMuted,
    fontSize: fontSize.sm,
    padding: spacing.xl,
  },

  // Category grid
  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  catItem: {
    width: "22%",
    aspectRatio: 0.9,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.xs,
  },
  catItemSelected: {
    borderColor: colors.primary,
    backgroundColor: "#EEF1FB",
  },
  catItemSuggested: {
    borderColor: colors.secondary,
    backgroundColor: colors.secondaryLight + "33",
  },
  catEmoji: { fontSize: 24 },
  catName: {
    fontSize: fontSize.xs - 1,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    textAlign: "center",
  },
  catCheck: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
