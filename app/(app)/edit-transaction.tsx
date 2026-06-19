import React, { useState, useCallback, useMemo } from "react";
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
import { router, useLocalSearchParams } from "expo-router";
import { useAccounts } from "@/src/hooks/queries/use-account-queries";
import { useCategories, type Category } from "@/src/hooks/queries/use-category-queries";
import {
  useUpdateTransaction,
  useDeleteTransaction,
  useSuggestCategory,
} from "@/src/hooks/mutations/use-transaction-mutations";
import { type Transaction } from "@/src/hooks/queries/use-transaction-queries";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";
import { formatVND } from "@/src/utils/format";

// ─── constants ────────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<
  "income" | "expense" | "transfer",
  { label: string; color: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  expense: { label: "Chi tiêu", color: colors.expense, icon: "trending-down-outline" },
  income:  { label: "Thu nhập", color: colors.income,  icon: "trending-up-outline" },
  transfer:{ label: "Chuyển tiền", color: colors.transfer, icon: "swap-horizontal-outline" },
};

const ACCOUNT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  cash:        "cash-outline",
  bank:        "card-outline",
  credit_card: "card",
  e_wallet:    "phone-portrait-outline",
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
  if (localDateStr(d) === localDateStr(new Date(now.getTime() - 86_400_000))) return "Hôm qua";
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatAmountDisplay(raw: string): string {
  if (!raw) return "";
  const n = parseInt(raw, 10);
  if (isNaN(n)) return "";
  return n.toLocaleString("vi-VN");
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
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
                style={[m.catItem, selected && m.catItemSelected, suggested && m.catItemSuggested]}
                onPress={() => { onSelect(cat.id); onClose(); }}
              >
                <Text style={m.catEmoji}>{cat.icon}</Text>
                <Text style={[m.catName, selected && { color: colors.primary }]} numberOfLines={2}>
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

// ─── main screen ──────────────────────────────────────────────────────────────

export default function EditTransactionScreen() {
  const { tx: txJson } = useLocalSearchParams<{ tx: string }>();
  const tx = useMemo(() => JSON.parse(txJson) as Transaction, [txJson]);

  const txType = tx.type;
  const typeConfig = TYPE_CONFIG[txType];
  const typeColor = typeConfig.color;

  const [amount, setAmount] = useState(() => {
    const n = parseFloat(tx.amount);
    return isNaN(n) ? "" : String(Math.round(n));
  });
  const [categoryId, setCategoryId] = useState(tx.categoryId ?? "");
  const [note, setNote] = useState(tx.note ?? "");
  const [date, setDate] = useState(() => new Date(tx.date));
  const [suggestedCatId, setSuggestedCatId] = useState<string | undefined>();

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const { data: accounts = [] } = useAccounts();
  const catType = txType === "transfer" ? undefined : (txType as "income" | "expense");
  const { data: categories = [] } = useCategories(catType);

  const updateTx = useUpdateTransaction();
  const deleteTx = useDeleteTransaction();
  const suggestCat = useSuggestCategory();

  const parsedAmount = useMemo(() => {
    const n = parseInt(amount, 10);
    return isNaN(n) ? 0 : n;
  }, [amount]);

  const selectedAccount = accounts.find((a) => a.id === tx.accountId);
  const selectedToAccount = accounts.find((a) => a.id === tx.toAccountId);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const isValid = parsedAmount > 0;

  const handleAmountChange = useCallback((text: string) => {
    setAmount(text.replace(/\D/g, ""));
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
        type: txType === "transfer" ? undefined : txType,
      });
      setSuggestedCatId(result.categoryId);
      setCategoryId(result.categoryId);
    } catch { /* silent */ }
  }, [note, parsedAmount, suggestCat, txType]);

  const handleSave = useCallback(async () => {
    if (!isValid) return;
    try {
      await updateTx.mutateAsync({
        id: tx.id,
        amount: parsedAmount,
        categoryId: categoryId || null,
        note: note.trim() || null,
        date: date.toISOString(),
      });
      router.back();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra, vui lòng thử lại";
      Alert.alert("Lỗi", msg);
    }
  }, [isValid, tx.id, parsedAmount, categoryId, note, date, updateTx]);

  const handleDelete = useCallback(() => {
    Alert.alert(
      "Xóa giao dịch",
      "Bạn có chắc muốn xóa giao dịch này không? Thao tác này không thể hoàn tác.",
      [
        { text: "Huỷ", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteTx.mutateAsync(tx.id);
              router.back();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : "Không thể xóa giao dịch";
              Alert.alert("Lỗi", msg);
            }
          },
        },
      ]
    );
  }, [tx.id, deleteTx]);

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
          <Text style={s.headerTitle}>Chỉnh sửa giao dịch</Text>
          <View style={s.headerBtn} />
        </View>

        {/* ── Type badge (read-only) ── */}
        <View style={[s.typeBadgeRow, { borderBottomColor: colors.border }]}>
          <View style={[s.typeBadge, { backgroundColor: typeColor + "18", borderColor: typeColor + "50" }]}>
            <Ionicons name={typeConfig.icon} size={14} color={typeColor} />
            <Text style={[s.typeBadgeText, { color: typeColor }]}>{typeConfig.label}</Text>
          </View>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Amount ── */}
          <View style={s.amountSection}>
            <Text style={[s.amountLabel, { color: typeColor }]}>{typeConfig.label}</Text>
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

          {/* ── Form card ── */}
          <View style={s.formCard}>
            {/* Account (read-only) */}
            <FormRow label="Ví">
              <View style={s.rowValueInner}>
                {selectedAccount && (
                  <Ionicons
                    name={ACCOUNT_ICONS[selectedAccount.type] ?? "wallet-outline"}
                    size={16}
                    color={colors.textMuted}
                  />
                )}
                <Text style={[s.rowValueText, { color: colors.textMuted }]} numberOfLines={1}>
                  {selectedAccount?.name ?? "—"}
                </Text>
                <Ionicons name="lock-closed-outline" size={12} color={colors.textMuted} />
              </View>
            </FormRow>

            {/* To Account (transfer, read-only) */}
            {txType === "transfer" && (
              <FormRow label="Ví đích">
                <View style={s.rowValueInner}>
                  {selectedToAccount && (
                    <Ionicons
                      name={ACCOUNT_ICONS[selectedToAccount.type] ?? "wallet-outline"}
                      size={16}
                      color={colors.textMuted}
                    />
                  )}
                  <Text style={[s.rowValueText, { color: colors.textMuted }]} numberOfLines={1}>
                    {selectedToAccount?.name ?? "—"}
                  </Text>
                  <Ionicons name="lock-closed-outline" size={12} color={colors.textMuted} />
                </View>
              </FormRow>
            )}

            {/* Category (not for transfer) */}
            {txType !== "transfer" && (
              <FormRow label="Danh mục" onPress={() => setShowCategoryPicker(true)}>
                {selectedCategory ? (
                  <View style={s.rowValueInner}>
                    <Text style={{ fontSize: 16 }}>{selectedCategory.icon}</Text>
                    <Text style={s.rowValueText} numberOfLines={1}>{selectedCategory.name}</Text>
                  </View>
                ) : (
                  <Text style={s.rowPlaceholder}>Chọn danh mục</Text>
                )}
              </FormRow>
            )}

            {/* Date */}
            <FormRow label="Ngày">
              <View style={s.dateRow}>
                <Pressable onPress={() => handleDateOffset(-1)} hitSlop={8}>
                  <Ionicons name="chevron-back" size={18} color={colors.primary} />
                </Pressable>
                <Text style={s.dateText}>{formatDateDisplay(date)}</Text>
                <Pressable onPress={() => handleDateOffset(1)} hitSlop={8}>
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

          {/* ── Save ── */}
          <Pressable
            style={({ pressed }) => [
              s.saveBtn,
              { backgroundColor: typeColor },
              (!isValid || updateTx.isPending) && s.btnDisabled,
              pressed && !updateTx.isPending && s.pressed,
            ]}
            onPress={handleSave}
            disabled={!isValid || updateTx.isPending}
          >
            {updateTx.isPending ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.textInverse} />
                <Text style={s.saveBtnText}>Lưu thay đổi</Text>
              </>
            )}
          </Pressable>

          {/* ── Delete ── */}
          <Pressable
            style={({ pressed }) => [s.deleteBtn, pressed && s.pressed, deleteTx.isPending && s.btnDisabled]}
            onPress={handleDelete}
            disabled={deleteTx.isPending}
          >
            {deleteTx.isPending ? (
              <ActivityIndicator size="small" color={colors.expense} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color={colors.expense} />
                <Text style={s.deleteBtnText}>Xóa giao dịch</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Pickers ── */}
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

// ─── FormRow ──────────────────────────────────────────────────────────────────

function FormRow({
  label,
  children,
  onPress,
  isLast = false,
}: {
  label: string;
  children: React.ReactNode;
  onPress?: () => void;
  isLast?: boolean;
}) {
  const content = (
    <View style={[s.formRow, isLast && { borderBottomWidth: 0 }]}>
      <Text style={s.formLabel}>{label}</Text>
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

  typeBadgeRow: {
    flexDirection: "row",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  typeBadgeText: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold },

  scroll: { flex: 1 },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },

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

  dateRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dateText: { fontSize: fontSize.base, color: colors.textPrimary, fontWeight: fontWeight.medium },

  noteInput: {
    fontSize: fontSize.base,
    color: colors.textPrimary,
    padding: 0,
    minHeight: 22,
  },

  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    minHeight: 52,
    ...shadow.md,
  },
  saveBtnText: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textInverse },

  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.expense,
    backgroundColor: colors.surface,
  },
  deleteBtnText: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.expense },

  btnDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
});

// ─── modal styles ─────────────────────────────────────────────────────────────

const m = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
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
  sheetTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.textPrimary },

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
  catItemSelected: { borderColor: colors.primary, backgroundColor: "#EEF1FB" },
  catItemSuggested: { borderColor: colors.secondary, backgroundColor: colors.secondaryLight + "33" },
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
