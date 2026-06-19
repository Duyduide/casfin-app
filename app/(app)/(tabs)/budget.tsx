import React, { useState, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useBudgets, type Budget } from "@/src/hooks/queries/use-budget-queries";
import { useDebts, type Debt, type DebtPayment } from "@/src/hooks/queries/use-debt-queries";
import { useCategories, type Category } from "@/src/hooks/queries/use-category-queries";
import {
  useAvailableDebtSourceTransactions,
  useAvailableDebtPaymentTransactions,
  type Transaction,
} from "@/src/hooks/queries/use-transaction-queries";
import {
  useCreateBudget,
  useUpdateBudget,
  useDeleteBudget,
} from "@/src/hooks/mutations/use-budget-mutations";
import {
  useCreateDebt,
  useDeleteDebt,
  useAddPayment,
} from "@/src/hooks/mutations/use-debt-mutations";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";
import { formatVND, formatShortVND } from "@/src/utils/format";

// ─── constants ────────────────────────────────────────────────────────────────

const PERIOD_LABEL: Record<string, string> = {
  weekly: "Tuần này",
  monthly: "Tháng này",
  yearly: "Năm này",
};

const PERIOD_OPTIONS = [
  { key: "weekly", label: "Hàng tuần" },
  { key: "monthly", label: "Hàng tháng" },
  { key: "yearly", label: "Hàng năm" },
] as const;

type DebtFilter = "all" | "lend" | "borrow";

// ─── helpers ──────────────────────────────────────────────────────────────────

function progressColor(ratio: number): string {
  if (ratio >= 1) return colors.expense;
  if (ratio >= 0.8) return colors.warning;
  return colors.income;
}

function formatDueDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return parseInt(digits, 10).toLocaleString("vi-VN");
}

function parseAmount(formatted: string): number {
  const n = parseInt(formatted.replace(/\D/g, ""), 10);
  return isNaN(n) ? 0 : n;
}

// ─── shared components ────────────────────────────────────────────────────────

function Skeleton({ w, h, br = radius.sm }: { w?: number | string; h: number; br?: number }) {
  return (
    <View style={{ width: w, height: h, borderRadius: br, backgroundColor: "rgba(0,0,0,0.08)" }} />
  );
}

function ProgressBar({ ratio }: { ratio: number }) {
  const safe = isNaN(ratio) ? 0 : ratio;
  const clamped = Math.min(1, Math.max(0, safe));
  const color = progressColor(safe);
  return (
    <View style={s.progressTrack}>
      <View
        style={[s.progressFill, { width: `${clamped * 100}%`, backgroundColor: color }]}
      />
    </View>
  );
}

function SheetHandle() {
  return (
    <View
      style={{
        width: 40, height: 4, borderRadius: 2,
        backgroundColor: colors.border,
        alignSelf: "center",
        marginTop: spacing.sm,
        marginBottom: spacing.md,
      }}
    />
  );
}

// ─── Segmented control ────────────────────────────────────────────────────────

function SegControl({
  active,
  onChange,
}: {
  active: "budget" | "debt";
  onChange: (v: "budget" | "debt") => void;
}) {
  return (
    <View style={s.segWrap}>
      {(["budget", "debt"] as const).map((key) => {
        const label = key === "budget" ? "Hũ chi tiêu" : "Sổ nợ";
        const isActive = active === key;
        return (
          <Pressable
            key={key}
            style={[s.segTab, isActive && s.segTabActive]}
            onPress={() => onChange(key)}
          >
            <Text style={[s.segTabText, isActive && s.segTabTextActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Budget pot card ──────────────────────────────────────────────────────────

const BudgetCard = React.memo(function BudgetCard({
  budget,
  onEdit,
  onDelete,
}: {
  budget: Budget;
  onEdit: (b: Budget) => void;
  onDelete: (b: Budget) => void;
}) {
  const limit = parseFloat(budget.limitAmount) || 0;
  const used = parseFloat(budget.usedAmount) || 0;
  const ratio = limit > 0 ? used / limit : 0;
  const remaining = limit - used;
  const color = progressColor(ratio);
  const isOver = ratio >= 1;

  return (
    <Pressable
      style={({ pressed }) => [s.budgetCard, pressed && s.pressed]}
      onPress={() => onEdit(budget)}
      onLongPress={() => onDelete(budget)}
      delayLongPress={500}
    >
      {/* Top row */}
      <View style={s.budgetCardTop}>
        <View style={s.budgetCardLeft}>
          <Text style={s.budgetEmoji}>{budget.category?.icon ?? "💰"}</Text>
          <View>
            <Text style={s.budgetCatName}>{budget.category?.name ?? "Danh mục"}</Text>
            <Text style={s.budgetPeriod}>{PERIOD_LABEL[budget.period] ?? budget.period}</Text>
          </View>
        </View>
        {isOver && (
          <View style={s.overBadge}>
            <Ionicons name="warning" size={11} color={colors.textInverse} />
            <Text style={s.overBadgeText}>Vượt</Text>
          </View>
        )}
      </View>

      {/* Progress */}
      <ProgressBar ratio={ratio} />

      {/* Amounts */}
      <View style={s.budgetCardBottom}>
        <Text style={[s.budgetUsed, { color }]}>{formatShortVND(used)}</Text>
        <Text style={s.budgetSep}>/</Text>
        <Text style={s.budgetLimit}>{formatShortVND(limit)}</Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.budgetRemaining, { color: isOver ? colors.expense : colors.textMuted }]}>
          {isOver
            ? `Vượt ${formatShortVND(Math.abs(remaining))}`
            : `Còn ${formatShortVND(remaining)}`}
        </Text>
      </View>
    </Pressable>
  );
});

// ─── Debt card ────────────────────────────────────────────────────────────────

const DebtCard = React.memo(function DebtCard({
  debt,
  onPress,
}: {
  debt: Debt;
  onPress: (d: Debt) => void;
}) {
  const isLend = debt.type === "lend";
  const dueStr = formatDueDate(debt.dueDate);
  const remaining = parseFloat(debt.remainingAmount) || 0;
  const total = parseFloat(debt.amount) || 0;
  const isPaid = remaining <= 0;

  return (
    <Pressable
      style={({ pressed }) => [s.debtCard, pressed && s.pressed]}
      onPress={() => onPress(debt)}
    >
      <View style={[s.debtTypeBar, { backgroundColor: isLend ? colors.successLight : colors.dangerLight }]} />
      <View style={s.debtCardBody}>
        <View style={s.debtCardTop}>
          <Text style={s.debtContact}>{debt.contactName}</Text>
          <View style={[s.debtBadge, { backgroundColor: isLend ? colors.successLight : colors.dangerLight }]}>
            <Text style={[s.debtBadgeText, { color: isLend ? colors.income : colors.expense }]}>
              {isLend ? "Cho vay" : "Đi vay"}
            </Text>
          </View>
        </View>

        <Text style={[s.debtRemaining, { color: isPaid ? colors.textMuted : (isLend ? colors.income : colors.expense) }]}>
          {isPaid ? "Đã tất toán" : `Còn ${formatVND(remaining)}`}
        </Text>

        <View style={s.debtCardFooter}>
          <Text style={s.debtTotal}>Tổng: {formatVND(total)}</Text>
          {dueStr && (
            <>
              <View style={s.debtDot} />
              <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
              <Text style={s.debtDue}>{dueStr}</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
});

// ─── AddBudgetModal ───────────────────────────────────────────────────────────

function AddBudgetModal({
  visible,
  categories,
  onClose,
}: {
  visible: boolean;
  categories: Category[];
  onClose: () => void;
}) {
  const [catId, setCatId] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const create = useCreateBudget();

  function reset() {
    setCatId(""); setAmount(""); setPeriod("monthly");
  }

  async function handleSubmit() {
    const parsed = parseAmount(amount);
    if (!catId || parsed <= 0) return;
    try {
      await create.mutateAsync({ categoryId: catId, limitAmount: parsed, period });
      reset(); onClose();
    } catch (e: unknown) {
      Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={[m.sheet, { maxHeight: "80%" }]}>
        <SheetHandle />
        <Text style={m.sheetTitle}>Tạo hũ chi tiêu</Text>

        {/* Period selector */}
        <View style={m.sectionLabel}><Text style={m.label}>Kỳ hạn</Text></View>
        <View style={m.optionRow}>
          {PERIOD_OPTIONS.map(({ key, label }) => (
            <Pressable
              key={key}
              style={[m.optionBtn, period === key && m.optionBtnActive]}
              onPress={() => setPeriod(key)}
            >
              <Text style={[m.optionText, period === key && m.optionTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Amount */}
        <View style={m.sectionLabel}><Text style={m.label}>Hạn mức</Text></View>
        <View style={m.amountRow}>
          <TextInput
            style={m.amountInput}
            value={amount}
            onChangeText={(t) => setAmount(formatAmountInput(t))}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
          />
          <Text style={m.amountUnit}>₫</Text>
        </View>

        {/* Category grid */}
        <View style={m.sectionLabel}><Text style={m.label}>Danh mục chi tiêu</Text></View>
        <ScrollView style={m.catScroll} showsVerticalScrollIndicator={false}>
          <View style={m.catGrid}>
            {categories.map((cat) => {
              const sel = cat.id === catId;
              return (
                <Pressable
                  key={cat.id}
                  style={[m.catItem, sel && m.catItemSel]}
                  onPress={() => setCatId(cat.id)}
                >
                  <Text style={m.catEmoji}>{cat.icon}</Text>
                  <Text style={[m.catName, sel && { color: colors.primary }]} numberOfLines={2}>
                    {cat.name}
                  </Text>
                  {sel && (
                    <View style={m.catCheck}>
                      <Ionicons name="checkmark" size={10} color={colors.textInverse} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <Pressable
          style={[m.submitBtn, (!catId || parseAmount(amount) <= 0 || create.isPending) && m.submitDisabled]}
          onPress={handleSubmit}
          disabled={!catId || parseAmount(amount) <= 0 || create.isPending}
        >
          {create.isPending ? (
            <ActivityIndicator color={colors.textInverse} />
          ) : (
            <Text style={m.submitText}>Tạo hũ chi tiêu</Text>
          )}
        </Pressable>
      </View>
    </Modal>
  );
}

// ─── EditBudgetModal ──────────────────────────────────────────────────────────

function EditBudgetModal({
  budget,
  onClose,
}: {
  budget: Budget | null;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(
    budget ? Math.round(parseFloat(budget.limitAmount)).toLocaleString("vi-VN") : ""
  );
  const update = useUpdateBudget();
  const deleteBudget = useDeleteBudget();

  if (!budget) return null;

  async function handleSave() {
    const parsed = parseAmount(amount);
    if (parsed <= 0) return;
    try {
      await update.mutateAsync({ id: budget!.id, limitAmount: parsed });
      onClose();
    } catch (e: unknown) {
      Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  }

  function handleDelete() {
    Alert.alert(
      "Xóa hũ chi tiêu",
      `Xóa hũ "${budget?.category?.name ?? "này"}"?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteBudget.mutateAsync(budget!.id);
              onClose();
            } catch (e: unknown) {
              Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
            }
          },
        },
      ]
    );
  }

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={m.sheet}>
        <SheetHandle />
        <View style={m.sheetHeaderRow}>
          <Text style={m.sheetTitle}>Chỉnh hũ chi tiêu</Text>
          <Pressable onPress={handleDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={colors.expense} />
          </Pressable>
        </View>

        {/* Read-only info */}
        <View style={m.infoRow}>
          <Text style={m.infoEmoji}>{budget.category?.icon ?? "💰"}</Text>
          <View>
            <Text style={m.infoName}>{budget.category?.name ?? "Danh mục"}</Text>
            <Text style={m.infoPeriod}>{PERIOD_LABEL[budget.period] ?? budget.period}</Text>
          </View>
        </View>

        <View style={m.sectionLabel}><Text style={m.label}>Hạn mức mới</Text></View>
        <View style={m.amountRow}>
          <TextInput
            style={m.amountInput}
            value={amount}
            onChangeText={(t) => setAmount(formatAmountInput(t))}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            selectTextOnFocus
          />
          <Text style={m.amountUnit}>₫</Text>
        </View>

        <Pressable
          style={[m.submitBtn, (parseAmount(amount) <= 0 || update.isPending) && m.submitDisabled]}
          onPress={handleSave}
          disabled={parseAmount(amount) <= 0 || update.isPending}
        >
          {update.isPending ? (
            <ActivityIndicator color={colors.textInverse} />
          ) : (
            <Text style={m.submitText}>Lưu thay đổi</Text>
          )}
        </Pressable>
      </View>
    </Modal>
  );
}

// ─── AddDebtModal ─────────────────────────────────────────────────────────────

function AddDebtModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [contactName, setContactName] = useState("");
  const [debtType, setDebtType] = useState<"lend" | "borrow">("lend");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const create = useCreateDebt();
  const { data: availableTxs = [], isLoading: txLoading } = useAvailableDebtSourceTransactions(debtType);

  function reset() {
    setContactName(""); setDebtType("lend"); setSelectedIds([]); setNote("");
  }

  function handleTypeChange(t: "lend" | "borrow") {
    setDebtType(t);
    setSelectedIds([]); // clear selection khi đổi loại
  }

  function toggleTransaction(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const totalAmount = selectedIds.reduce((sum, id) => {
    const tx = availableTxs.find((t) => t.id === id);
    return sum + (tx ? parseFloat(tx.amount) : 0);
  }, 0);

  async function handleSubmit() {
    if (!contactName.trim() || selectedIds.length === 0) return;
    try {
      await create.mutateAsync({
        contactName: contactName.trim(),
        type: debtType,
        transactionIds: selectedIds,
        note: note.trim() || undefined,
      });
      reset(); onClose();
    } catch (e: unknown) {
      Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  }

  const isValid = contactName.trim().length > 0 && selectedIds.length > 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={[m.sheet, { maxHeight: "88%" }]}>
        <SheetHandle />
        <Text style={m.sheetTitle}>Thêm khoản nợ</Text>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Type */}
          <View style={m.optionRow}>
            {(["lend", "borrow"] as const).map((t) => {
              const label = t === "lend" ? "Cho vay" : "Đi vay";
              const color = t === "lend" ? colors.income : colors.expense;
              const active = debtType === t;
              return (
                <Pressable
                  key={t}
                  style={[m.optionBtn, active && { backgroundColor: color, borderColor: color }]}
                  onPress={() => handleTypeChange(t)}
                >
                  <Text style={[m.optionText, active && { color: colors.textInverse }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Contact */}
          <View style={m.sectionLabel}><Text style={m.label}>Tên người vay / cho vay</Text></View>
          <TextInput
            style={m.textInput}
            value={contactName}
            onChangeText={setContactName}
            placeholder="Nguyễn Văn A"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
            maxLength={100}
          />

          {/* Transaction picker */}
          <View style={m.sectionLabel}>
            <Text style={m.label}>
              Chọn giao dịch {debtType === "lend" ? '"Cho vay"' : '"Đi vay"'}
            </Text>
          </View>

          {txLoading ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} />
          ) : availableTxs.length === 0 ? (
            <View style={m.txPickerEmpty}>
              <Text style={m.txPickerEmptyText}>
                Chưa có giao dịch {debtType === "lend" ? '"Cho vay"' : '"Đi vay"'} nào chưa được gắn vào khoản nợ.
                {"\n"}Hãy tạo giao dịch với danh mục phù hợp trước.
              </Text>
            </View>
          ) : (
            availableTxs.map((tx: Transaction) => {
              const selected = selectedIds.includes(tx.id);
              return (
                <Pressable
                  key={tx.id}
                  style={[m.txPickerRow, selected && m.txPickerRowSelected]}
                  onPress={() => toggleTransaction(tx.id)}
                >
                  <Ionicons
                    name={selected ? "checkmark-circle" : "ellipse-outline"}
                    size={22}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={m.txPickerNote} numberOfLines={1}>
                      {tx.note ?? new Date(tx.date).toLocaleDateString("vi-VN")}
                    </Text>
                    <Text style={m.txPickerCat}>
                      {tx.category?.icon} {tx.category?.name} ·{" "}
                      {new Date(tx.date).toLocaleDateString("vi-VN")}
                    </Text>
                  </View>
                  <Text style={[m.txPickerAmount, { color: colors.expense }]}>
                    {formatVND(parseFloat(tx.amount))}
                  </Text>
                </Pressable>
              );
            })
          )}

          {selectedIds.length > 0 && (
            <View style={m.txTotalRow}>
              <Text style={m.txTotalLabel}>Tổng số tiền:</Text>
              <Text style={m.txTotalAmount}>{formatVND(totalAmount)}</Text>
            </View>
          )}

          {/* Note */}
          <View style={m.sectionLabel}><Text style={m.label}>Ghi chú (tùy chọn)</Text></View>
          <TextInput
            style={m.textInput}
            value={note}
            onChangeText={setNote}
            placeholder="Thêm ghi chú..."
            placeholderTextColor={colors.textMuted}
            maxLength={200}
          />

          <Pressable
            style={[m.submitBtn, (!isValid || create.isPending) && m.submitDisabled]}
            onPress={handleSubmit}
            disabled={!isValid || create.isPending}
          >
            {create.isPending ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <Text style={m.submitText}>Thêm khoản nợ</Text>
            )}
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── DebtDetailModal ──────────────────────────────────────────────────────────

function DebtDetailModal({
  debt,
  onClose,
}: {
  debt: Debt | null;
  onClose: () => void;
}) {
  const [selectedPayTxId, setSelectedPayTxId] = useState<string | null>(null);
  const [payNote, setPayNote] = useState("");
  const [showPayForm, setShowPayForm] = useState(false);
  const addPayment = useAddPayment();
  const deleteDebt = useDeleteDebt();
  const { data: availablePayTxs = [] } = useAvailableDebtPaymentTransactions(debt?.type ?? "lend");

  if (!debt) return null;

  const isLend = debt.type === "lend";
  const remaining = parseFloat(debt.remainingAmount) || 0;
  const isPaid = remaining <= 0;

  async function handlePayment() {
    if (!selectedPayTxId) return;
    try {
      await addPayment.mutateAsync({
        id: debt.id,
        transactionId: selectedPayTxId,
        note: payNote.trim() || undefined,
      });
      setSelectedPayTxId(null); setPayNote(""); setShowPayForm(false);
    } catch (e: unknown) {
      Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  }

  function handleDelete() {
    Alert.alert("Xóa khoản nợ", `Xóa khoản nợ với "${debt.contactName}"?`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteDebt.mutateAsync(debt.id);
            onClose();
          } catch (e: unknown) {
            Alert.alert("Lỗi", e instanceof Error ? e.message : "Có lỗi xảy ra");
          }
        },
      },
    ]);
  }

  const selectedPayTx = availablePayTxs.find((t) => t.id === selectedPayTxId);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={m.overlay} onPress={onClose} />
      <View style={[m.sheet, { maxHeight: "88%" }]}>
        <SheetHandle />

        {/* Header */}
        <View style={m.sheetHeaderRow}>
          <View>
            <Text style={m.sheetTitle}>{debt.contactName}</Text>
            <Text style={[m.infoSubtitle, { color: isLend ? colors.income : colors.expense }]}>
              {isLend ? "Cho vay" : "Đi vay"} · {formatVND(debt.amount)}
            </Text>
          </View>
          <Pressable onPress={handleDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={colors.expense} />
          </Pressable>
        </View>

        {/* Remaining */}
        <View style={m.remainingCard}>
          <Text style={m.remainingLabel}>Còn lại</Text>
          <Text style={[m.remainingAmount, { color: isPaid ? colors.textMuted : (isLend ? colors.income : colors.expense) }]}>
            {isPaid ? "Đã tất toán ✓" : formatVND(remaining)}
          </Text>
        </View>

        <ScrollView style={m.payHistoryScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Source transactions */}
          {debt.transactions.length > 0 && (
            <>
              <Text style={m.payHistoryTitle}>
                {isLend ? "Giao dịch cho vay" : "Giao dịch đi vay"}
              </Text>
              {debt.transactions.map((tx: Transaction) => (
                <View key={tx.id} style={m.payHistoryRow}>
                  <Text style={{ fontSize: 16 }}>{tx.category?.icon ?? "💸"}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={m.payHistoryAmount}>{formatVND(parseFloat(tx.amount))}</Text>
                    {tx.note && <Text style={m.payHistoryNote}>{tx.note}</Text>}
                  </View>
                  <Text style={m.payHistoryDate}>
                    {new Date(tx.date).toLocaleDateString("vi-VN")}
                  </Text>
                </View>
              ))}
            </>
          )}

          {/* Payment history */}
          {debt.payments.length > 0 && (
            <>
              <Text style={[m.payHistoryTitle, { marginTop: spacing.md }]}>Lịch sử thanh toán</Text>
              {debt.payments.map((p: DebtPayment) => (
                <View key={p.id} style={m.payHistoryRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.income} />
                  <View style={{ flex: 1 }}>
                    <Text style={m.payHistoryAmount}>{formatVND(p.amount)}</Text>
                    {p.note && <Text style={m.payHistoryNote}>{p.note}</Text>}
                    {p.transaction?.note && !p.note && (
                      <Text style={m.payHistoryNote}>{p.transaction.note}</Text>
                    )}
                  </View>
                  <Text style={m.payHistoryDate}>
                    {new Date(p.createdAt).toLocaleDateString("vi-VN")}
                  </Text>
                </View>
              ))}
            </>
          )}

          {/* Payment form */}
          {!isPaid && (
            showPayForm ? (
              <View style={m.payForm}>
                <Text style={m.payFormTitle}>
                  Chọn giao dịch {isLend ? '"Thu nợ"' : '"Trả nợ"'}
                </Text>

                {availablePayTxs.length === 0 ? (
                  <View style={m.txPickerEmpty}>
                    <Text style={m.txPickerEmptyText}>
                      Chưa có giao dịch {isLend ? '"Thu nợ"' : '"Trả nợ"'} nào chưa được ghi nhận.
                      {"\n"}Hãy tạo giao dịch với danh mục phù hợp trước.
                    </Text>
                  </View>
                ) : (
                  availablePayTxs.map((tx: Transaction) => {
                    const selected = selectedPayTxId === tx.id;
                    return (
                      <Pressable
                        key={tx.id}
                        style={[m.txPickerRow, selected && m.txPickerRowSelected]}
                        onPress={() => setSelectedPayTxId(selected ? null : tx.id)}
                      >
                        <Ionicons
                          name={selected ? "radio-button-on" : "radio-button-off"}
                          size={22}
                          color={selected ? colors.primary : colors.textMuted}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={m.txPickerNote} numberOfLines={1}>
                            {tx.note ?? new Date(tx.date).toLocaleDateString("vi-VN")}
                          </Text>
                          <Text style={m.txPickerCat}>
                            {tx.category?.icon} {tx.category?.name} ·{" "}
                            {new Date(tx.date).toLocaleDateString("vi-VN")}
                          </Text>
                        </View>
                        <Text style={[m.txPickerAmount, { color: colors.income }]}>
                          {formatVND(parseFloat(tx.amount))}
                        </Text>
                      </Pressable>
                    );
                  })
                )}

                {selectedPayTx && (
                  <View style={m.txTotalRow}>
                    <Text style={m.txTotalLabel}>Số tiền ghi nhận:</Text>
                    <Text style={m.txTotalAmount}>{formatVND(parseFloat(selectedPayTx.amount))}</Text>
                  </View>
                )}

                <TextInput
                  style={[m.textInput, { marginTop: spacing.sm }]}
                  value={payNote}
                  onChangeText={setPayNote}
                  placeholder="Ghi chú thanh toán (tùy chọn)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={200}
                />

                <View style={m.payFormActions}>
                  <Pressable
                    style={m.cancelBtn}
                    onPress={() => { setShowPayForm(false); setSelectedPayTxId(null); setPayNote(""); }}
                  >
                    <Text style={m.cancelBtnText}>Hủy</Text>
                  </Pressable>
                  <Pressable
                    style={[m.submitBtn, { flex: 1 }, (!selectedPayTxId || addPayment.isPending) && m.submitDisabled]}
                    onPress={handlePayment}
                    disabled={!selectedPayTxId || addPayment.isPending}
                  >
                    {addPayment.isPending ? (
                      <ActivityIndicator color={colors.textInverse} />
                    ) : (
                      <Text style={m.submitText}>Xác nhận</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable style={m.payBtn} onPress={() => setShowPayForm(true)}>
                <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                <Text style={m.payBtnText}>Ghi nhận thanh toán</Text>
              </Pressable>
            )
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Budget tab ───────────────────────────────────────────────────────────────

function BudgetTab() {
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<Budget | null>(null);
  const { data: budgets = [], isLoading, refetch, isRefetching } = useBudgets();
  const { data: expenseCategories = [] } = useCategories("expense");

  const summary = useMemo(() => {
    const totalLimit = budgets.reduce((s, b) => s + (parseFloat(b.limitAmount) || 0), 0);
    const totalUsed = budgets.reduce((s, b) => s + (parseFloat(b.usedAmount) || 0), 0);
    const overCount = budgets.filter((b) => parseFloat(b.usedAmount) >= parseFloat(b.limitAmount)).length;
    const totalRemaining = totalLimit - totalUsed;
    return { totalLimit, totalUsed, overCount, totalRemaining };
  }, [budgets]);

  return (
    <>
      <ScrollView
        style={s.tabContent}
        contentContainerStyle={s.tabContentInner}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching && !isLoading} onRefresh={refetch}
            tintColor={colors.primary} colors={[colors.primary]} />
        }
      >
        {/* Summary card */}
        {!isLoading && budgets.length > 0 && (
          <View style={s.summaryCard}>
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Đã chi</Text>
              <Text style={[s.summaryValue, { color: colors.expense }]}>
                {formatShortVND(summary.totalUsed)}
              </Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Hạn mức</Text>
              <Text style={s.summaryValue}>{formatShortVND(summary.totalLimit)}</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Còn lại</Text>
              <Text style={[s.summaryValue, {
                color: summary.totalRemaining < 0 ? colors.expense : colors.income,
              }]}>
                {summary.totalRemaining < 0
                  ? `-${formatShortVND(Math.abs(summary.totalRemaining))}`
                  : formatShortVND(summary.totalRemaining)}
              </Text>
            </View>
          </View>
        )}

        {/* List */}
        {isLoading ? (
          [1, 2, 3].map((i) => <BudgetCardSkeleton key={i} />)
        ) : budgets.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title="Chưa có hũ chi tiêu"
            sub="Tạo hũ để kiểm soát chi tiêu theo danh mục"
          />
        ) : (
          budgets.map((b) => (
            <BudgetCard
              key={b.id}
              budget={b}
              onEdit={setEditTarget}
              onDelete={(b) =>
                Alert.alert("Xóa hũ", `Xóa hũ "${b.category?.name}"?`, [
                  { text: "Hủy", style: "cancel" },
                  { text: "Xóa", style: "destructive", onPress: () => setEditTarget(b) },
                ])
              }
            />
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={({ pressed }) => [s.fab, pressed && s.pressed]}
        onPress={() => setShowAdd(true)}
      >
        <Ionicons name="add" size={26} color={colors.textInverse} />
      </Pressable>

      <AddBudgetModal
        visible={showAdd}
        categories={expenseCategories}
        onClose={() => setShowAdd(false)}
      />
      <EditBudgetModal budget={editTarget} onClose={() => setEditTarget(null)} />
    </>
  );
}

function BudgetCardSkeleton() {
  return (
    <View style={[s.budgetCard, { gap: spacing.sm }]}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <Skeleton w={36} h={36} br={radius.md} />
        <View style={{ gap: 6, flex: 1 }}>
          <Skeleton w={100} h={14} />
          <Skeleton w={60} h={11} />
        </View>
      </View>
      <Skeleton w="100%" h={8} br={4} />
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        <Skeleton w={70} h={12} />
        <Skeleton w={40} h={12} />
      </View>
    </View>
  );
}

// ─── Debt tab ─────────────────────────────────────────────────────────────────

function DebtTab() {
  const [filter, setFilter] = useState<DebtFilter>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const { data: debts = [], isLoading, refetch, isRefetching } = useDebts();

  const filtered = useMemo(
    () => (filter === "all" ? debts : debts.filter((d) => d.type === filter)),
    [debts, filter]
  );

  const summary = useMemo(() => {
    const totalLent = debts
      .filter((d) => d.type === "lend")
      .reduce((s, d) => s + (parseFloat(d.remainingAmount) || 0), 0);
    const totalBorrowed = debts
      .filter((d) => d.type === "borrow")
      .reduce((s, d) => s + (parseFloat(d.remainingAmount) || 0), 0);
    return { totalLent, totalBorrowed };
  }, [debts]);

  return (
    <>
      {/* Filter chips */}
      <View style={s.chipRow}>
        {([
          { key: "all", label: "Tất cả" },
          { key: "lend", label: "Cho vay" },
          { key: "borrow", label: "Đi vay" },
        ] as { key: DebtFilter; label: string }[]).map(({ key, label }) => {
          const active = filter === key;
          return (
            <Pressable
              key={key}
              style={[s.chip, active && s.chipActive]}
              onPress={() => setFilter(key)}
              hitSlop={6}
            >
              <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={s.tabContent}
        contentContainerStyle={s.tabContentInner}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching && !isLoading} onRefresh={refetch}
            tintColor={colors.primary} colors={[colors.primary]} />
        }
      >
        {/* Summary */}
        {!isLoading && debts.length > 0 && (
          <View style={s.summaryCard}>
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Đang cho vay</Text>
              <Text style={[s.summaryValue, { color: colors.income }]}>
                {formatShortVND(summary.totalLent)}
              </Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Đang đi vay</Text>
              <Text style={[s.summaryValue, { color: colors.expense }]}>
                {formatShortVND(summary.totalBorrowed)}
              </Text>
            </View>
          </View>
        )}

        {isLoading ? (
          [1, 2, 3].map((i) => <DebtCardSkeleton key={i} />)
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="Không có khoản nợ"
            sub={filter === "all" ? "Thêm khoản vay mượn để theo dõi" : `Không có khoản ${filter === "lend" ? "cho vay" : "đi vay"}`}
          />
        ) : (
          filtered.map((d) => (
            <DebtCard key={d.id} debt={d} onPress={setSelectedDebt} />
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={({ pressed }) => [s.fab, pressed && s.pressed]}
        onPress={() => setShowAdd(true)}
      >
        <Ionicons name="add" size={26} color={colors.textInverse} />
      </Pressable>

      <AddDebtModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <DebtDetailModal
        debt={selectedDebt}
        onClose={() => setSelectedDebt(null)}
      />
    </>
  );
}

function DebtCardSkeleton() {
  return (
    <View style={[s.debtCard, { gap: spacing.sm }]}>
      <View style={s.debtTypeBar} />
      <View style={[s.debtCardBody, { gap: spacing.sm }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Skeleton w={120} h={14} />
          <Skeleton w={60} h={20} br={radius.sm} />
        </View>
        <Skeleton w={100} h={18} />
        <Skeleton w={150} h={11} />
      </View>
    </View>
  );
}

// ─── shared empty state ───────────────────────────────────────────────────────

function EmptyState({
  icon,
  title,
  sub,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub: string;
}) {
  return (
    <View style={s.emptyState}>
      <Ionicons name={icon} size={52} color={colors.textMuted} />
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptySub}>{sub}</Text>
    </View>
  );
}

// ─── main screen ──────────────────────────────────────────────────────────────

export default function BudgetScreen() {
  const [activeTab, setActiveTab] = useState<"budget" | "debt">("budget");

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Ngân sách</Text>
      </View>

      {/* Segmented control */}
      <SegControl active={activeTab} onChange={setActiveTab} />

      {/* Content */}
      <View style={{ flex: 1 }}>
        {activeTab === "budget" ? <BudgetTab /> : <DebtTab />}
      </View>
    </SafeAreaView>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTitle: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.textPrimary },

  // Segmented control
  segWrap: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  segTab: {
    flex: 1,
    paddingVertical: spacing.sm - 2,
    borderRadius: radius.full,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  segTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segTabText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textMuted },
  segTabTextActive: { color: colors.textInverse },

  // Tab content
  tabContent: { flex: 1 },
  tabContentInner: { padding: spacing.md, gap: spacing.sm, paddingBottom: 100 },

  // Summary card
  summaryCard: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.sm,
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 4 },
  summaryLabel: { fontSize: fontSize.xs, color: colors.textMuted },
  summaryValue: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.textPrimary },
  summaryDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 4 },

  // Budget card
  budgetCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadow.sm,
  },
  budgetCardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  budgetCardLeft: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  budgetEmoji: { fontSize: 28 },
  budgetCatName: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  budgetPeriod: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  overBadge: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: colors.expense,
    borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 3,
  },
  overBadgeText: { fontSize: fontSize.xs - 1, fontWeight: fontWeight.bold, color: colors.textInverse },

  progressTrack: { height: 8, borderRadius: 4, backgroundColor: colors.borderLight, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4 },

  budgetCardBottom: { flexDirection: "row", alignItems: "center", gap: 4 },
  budgetUsed: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  budgetSep: { fontSize: fontSize.sm, color: colors.textMuted },
  budgetLimit: { fontSize: fontSize.sm, color: colors.textSecondary },
  budgetRemaining: { fontSize: fontSize.xs, fontWeight: fontWeight.medium },

  // Debt card
  debtCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    flexDirection: "row",
    overflow: "hidden",
    ...shadow.sm,
  },
  debtTypeBar: { width: 4, backgroundColor: colors.border },
  debtCardBody: { flex: 1, padding: spacing.md, gap: 4 },
  debtCardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  debtContact: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  debtBadge: { borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  debtBadgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  debtRemaining: { fontSize: fontSize.md, fontWeight: fontWeight.bold },
  debtCardFooter: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  debtTotal: { fontSize: fontSize.xs, color: colors.textMuted },
  debtDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.textMuted },
  debtDue: { fontSize: fontSize.xs, color: colors.textMuted },

  // Filter chips
  chipRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 32,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },
  chipTextActive: { color: colors.textInverse },

  // Empty
  emptyState: { alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.xxl + spacing.lg },
  emptyTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  emptySub: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: "center", maxWidth: 240 },

  // FAB
  fab: {
    position: "absolute",
    bottom: spacing.xl,
    right: spacing.md,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.lg,
  },

  pressed: { opacity: 0.75 },
});

// ─── modal styles ─────────────────────────────────────────────────────────────

const m = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sheetTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.textPrimary, marginBottom: spacing.md },
  sheetHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },

  // Sections
  sectionLabel: { marginBottom: 6, marginTop: spacing.md },
  label: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },

  // Period / type options
  optionRow: { flexDirection: "row", gap: spacing.sm },
  optionBtn: {
    flex: 1, paddingVertical: spacing.sm, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.border, alignItems: "center",
  },
  optionBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },
  optionTextActive: { color: colors.textInverse },

  // Amount
  amountRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  amountInput: { flex: 1, fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.textPrimary, padding: 0 },
  amountUnit: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.textSecondary },

  // Text input
  textInput: {
    backgroundColor: colors.surfaceAlt, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    fontSize: fontSize.base, color: colors.textPrimary, minHeight: 44,
  },

  // Category grid
  catScroll: { maxHeight: 220 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingBottom: spacing.sm },
  catItem: {
    width: "22%", aspectRatio: 0.9, alignItems: "center", justifyContent: "center",
    gap: 4, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.borderLight,
    backgroundColor: colors.surfaceAlt, padding: spacing.xs,
  },
  catItemSel: { borderColor: colors.primary, backgroundColor: "#EEF1FB" },
  catEmoji: { fontSize: 22 },
  catName: { fontSize: 10, fontWeight: fontWeight.medium, color: colors.textSecondary, textAlign: "center" },
  catCheck: {
    position: "absolute", top: 3, right: 3, width: 14, height: 14, borderRadius: 7,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },

  // Edit modal info
  infoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  infoEmoji: { fontSize: 28 },
  infoName: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  infoPeriod: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  infoSubtitle: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, marginTop: 2 },

  // Debt detail
  remainingCard: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, alignItems: "center", marginBottom: spacing.md },
  remainingLabel: { fontSize: fontSize.xs, color: colors.textMuted },
  remainingAmount: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, marginTop: 4 },

  payHistoryScroll: { maxHeight: 280 },
  payHistoryTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.textSecondary, marginBottom: spacing.sm },
  payHistoryRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  payHistoryAmount: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  payHistoryNote: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  payHistoryDate: { fontSize: fontSize.xs, color: colors.textMuted },

  // Payment form
  payBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.primary, borderStyle: "dashed", marginTop: spacing.md },
  payBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.primary },
  payForm: { marginTop: spacing.md, gap: spacing.sm },
  payFormTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  payFormActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  cancelBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  cancelBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },

  // Submit
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
    minHeight: 50,
    ...shadow.sm,
  },
  submitDisabled: { opacity: 0.45 },
  submitText: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textInverse },

  // Transaction picker (debt source / payment)
  txPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.xs,
    backgroundColor: colors.surfaceAlt,
  },
  txPickerRowSelected: {
    borderColor: colors.primary,
    backgroundColor: "#EEF1FB",
  },
  txPickerNote: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textPrimary },
  txPickerCat: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  txPickerAmount: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  txPickerEmpty: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  txPickerEmptyText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  txTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  txTotalLabel: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },
  txTotalAmount: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.textPrimary },
});
