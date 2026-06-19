import React, { useState, useCallback } from "react";
import {
  Alert,
  FlatList,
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
import { Ionicons } from "@expo/vector-icons";
import {
  useCategories,
  type Category,
} from "@/src/hooks/queries/use-category-queries";
import {
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from "@/src/hooks/mutations/use-category-mutations";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "@/src/theme";

// ─── constants ────────────────────────────────────────────────────────────────

const POPULAR_EMOJIS = [
  "🍜", "🍔", "☕", "🛒", "🚗", "🏠", "💊", "📚",
  "🎮", "✈️", "👔", "💄", "🎁", "🐶", "🌿", "⚽",
  "🎵", "💻", "📱", "🔧", "💡", "🧾", "💰", "💳",
  "🏦", "🏋️", "🎨", "📷", "🎬", "🛵", "🚌", "⛽",
  "🌊", "🎯", "💸",
];

type CategoryType = "income" | "expense";

interface FormState {
  name: string;
  icon: string;
  type: CategoryType;
}

const EMPTY_FORM: FormState = { name: "", icon: "💸", type: "expense" };

// ─── sub-components ───────────────────────────────────────────────────────────

function TypeBadge({ type }: { type: string }) {
  const isIncome = type === "income";
  return (
    <View style={[s.badge, isIncome ? s.badgeIncome : s.badgeExpense]}>
      <Text style={[s.badgeText, isIncome ? s.badgeTextIncome : s.badgeTextExpense]}>
        {isIncome ? "Thu" : "Chi"}
      </Text>
    </View>
  );
}

function CategoryItem({
  item,
  onEdit,
  onDelete,
}: {
  item: Category;
  onEdit: (item: Category) => void;
  onDelete: (item: Category) => void;
}) {
  return (
    <View style={s.itemRow}>
      <View style={[s.iconBox, { backgroundColor: item.type === "income" ? colors.successLight : colors.dangerLight }]}>
        <Text style={s.iconEmoji}>{item.icon}</Text>
      </View>
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
        <View style={s.itemBadges}>
          <TypeBadge type={item.type} />
          {item.isDefault && (
            <View style={s.badgeDefault}>
              <Text style={s.badgeDefaultText}>Mặc định</Text>
            </View>
          )}
        </View>
      </View>
      {!item.isDefault && (
        <View style={s.itemActions}>
          <Pressable
            style={({ pressed }) => [s.actionBtn, pressed && s.pressed]}
            onPress={() => onEdit(item)}
            hitSlop={6}
          >
            <Ionicons name="pencil-outline" size={18} color={colors.primary} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.actionBtn, pressed && s.pressed]}
            onPress={() => onDelete(item)}
            hitSlop={6}
          >
            <Ionicons name="trash-outline" size={18} color={colors.expense} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ─── category form modal ───────────────────────────────────────────────────────

function CategoryFormModal({
  visible,
  editingItem,
  onClose,
}: {
  visible: boolean;
  editingItem: Category | null;
  onClose: () => void;
}) {
  const isEdit = !!editingItem;
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (visible) {
      setForm(
        editingItem
          ? { name: editingItem.name, icon: editingItem.icon, type: editingItem.type }
          : EMPTY_FORM
      );
    }
  }, [visible, editingItem]);

  const handleSave = useCallback(() => {
    if (!form.name.trim()) {
      Alert.alert("Lỗi", "Vui lòng nhập tên danh mục");
      return;
    }
    if (isEdit && editingItem) {
      updateMutation.mutate(
        { id: editingItem.id, name: form.name.trim(), icon: form.icon },
        { onSuccess: onClose }
      );
    } else {
      createMutation.mutate(
        { name: form.name.trim(), icon: form.icon, type: form.type },
        { onSuccess: onClose }
      );
    }
  }, [form, isEdit, editingItem, createMutation, updateMutation, onClose]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={s.sheetWrapper}
      >
        <View style={s.sheet}>
          {/* handle */}
          <View style={s.handle} />

          <Text style={s.sheetTitle}>{isEdit ? "Sửa danh mục" : "Thêm danh mục"}</Text>

          {/* type toggle — disabled when editing */}
          {!isEdit && (
            <View style={s.typeRow}>
              {(["expense", "income"] as CategoryType[]).map((t) => (
                <Pressable
                  key={t}
                  style={[s.typeChip, form.type === t && s.typeChipActive]}
                  onPress={() => setForm((f) => ({ ...f, type: t }))}
                >
                  <Text style={[s.typeChipText, form.type === t && s.typeChipTextActive]}>
                    {t === "income" ? "Thu nhập" : "Chi tiêu"}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* name input */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Tên danh mục</Text>
            <TextInput
              style={s.textInput}
              placeholder="Ví dụ: Ăn uống, Lương..."
              placeholderTextColor={colors.textMuted}
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              maxLength={40}
              returnKeyType="done"
            />
          </View>

          {/* emoji picker */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>
              Icon — đang chọn: <Text style={s.selectedEmoji}>{form.icon}</Text>
            </Text>
            <ScrollView
              horizontal={false}
              style={s.emojiScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={s.emojiGrid}>
                {POPULAR_EMOJIS.map((emoji) => (
                  <Pressable
                    key={emoji}
                    style={[s.emojiCell, form.icon === emoji && s.emojiCellActive]}
                    onPress={() => setForm((f) => ({ ...f, icon: emoji }))}
                  >
                    <Text style={s.emojiChar}>{emoji}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* actions */}
          <View style={s.formActions}>
            <Pressable style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelBtnText}>Huỷ</Text>
            </Pressable>
            <Pressable
              style={[s.saveBtn, isPending && s.saveBtnDisabled]}
              onPress={handleSave}
              disabled={isPending}
            >
              <Text style={s.saveBtnText}>{isPending ? "Đang lưu..." : "Lưu"}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── main screen ──────────────────────────────────────────────────────────────

export default function CategoriesScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<Category | null>(null);

  const { data: categories = [], isLoading, refetch, isRefetching } = useCategories();
  const deleteMutation = useDeleteCategory();

  const openAdd = useCallback(() => {
    setEditingItem(null);
    setModalVisible(true);
  }, []);

  const openEdit = useCallback((item: Category) => {
    setEditingItem(item);
    setModalVisible(true);
  }, []);

  const handleDelete = useCallback(
    (item: Category) => {
      Alert.alert(
        "Xoá danh mục",
        `Bạn có chắc muốn xoá "${item.name}"? Các giao dịch thuộc danh mục này sẽ được chuyển sang "Giao dịch khác".`,
        [
          { text: "Huỷ", style: "cancel" },
          {
            text: "Xoá",
            style: "destructive",
            onPress: () => deleteMutation.mutate(item.id),
          },
        ]
      );
    },
    [deleteMutation]
  );

  const renderItem = useCallback(
    ({ item }: { item: Category }) => (
      <CategoryItem item={item} onEdit={openEdit} onDelete={handleDelete} />
    ),
    [openEdit, handleDelete]
  );

  const keyExtractor = useCallback((item: Category) => item.id, []);

  // Sort: default category last, then alphabetical within same type
  const sorted = [...categories].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? 1 : -1;
    if (a.type !== b.type) return a.type === "expense" ? -1 : 1;
    return a.name.localeCompare(b.name, "vi");
  });

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      {/* header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Danh mục</Text>
        <Pressable
          style={({ pressed }) => [s.addBtn, pressed && s.pressed]}
          onPress={openAdd}
          hitSlop={8}
        >
          <Ionicons name="add-circle-outline" size={26} color={colors.primary} />
        </Pressable>
      </View>

      <FlatList
        data={sorted}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isLoading}
            onRefresh={refetch}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          isLoading ? null : (
            <View style={s.emptyState}>
              <Ionicons name="pricetags-outline" size={48} color={colors.textMuted} />
              <Text style={s.emptyTitle}>Chưa có danh mục</Text>
              <Text style={s.emptySub}>Bấm + để thêm danh mục đầu tiên</Text>
            </View>
          )
        }
        ItemSeparatorComponent={() => <View style={s.separator} />}
      />

      <CategoryFormModal
        visible={modalVisible}
        editingItem={editingItem}
        onClose={() => setModalVisible(false)}
      />
    </SafeAreaView>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  addBtn: { padding: spacing.xs },

  listContent: { padding: spacing.md, paddingBottom: spacing.xxl },

  // item
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.sm,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  iconEmoji: { fontSize: 22 },
  itemInfo: { flex: 1, gap: 4 },
  itemName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  itemBadges: { flexDirection: "row", gap: spacing.xs },
  itemActions: { flexDirection: "row", gap: spacing.xs },
  actionBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: colors.background,
  },

  separator: { height: spacing.sm },

  // badges
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  badgeIncome: { backgroundColor: colors.successLight },
  badgeExpense: { backgroundColor: colors.dangerLight },
  badgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  badgeTextIncome: { color: colors.income },
  badgeTextExpense: { color: colors.expense },
  badgeDefault: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.secondaryLight,
  },
  badgeDefaultText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },

  // empty
  emptyState: {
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
  emptySub: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: "center" },

  // modal / sheet
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheetWrapper: { justifyContent: "flex-end", flex: 1 },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.xs,
  },
  sheetTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    textAlign: "center",
  },

  // type toggle
  typeRow: { flexDirection: "row", gap: spacing.sm },
  typeChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  typeChipTextActive: { color: colors.textInverse },

  // field
  fieldGroup: { gap: spacing.xs },
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  selectedEmoji: { fontSize: fontSize.sm },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    minHeight: 44,
  },

  // emoji picker
  emojiScroll: { maxHeight: 160 },
  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  emojiCell: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: "transparent",
  },
  emojiCellActive: {
    borderColor: colors.primary,
    backgroundColor: "#E8EBF7",
  },
  emojiChar: { fontSize: 22 },

  // form actions
  formActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  cancelBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  saveBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textInverse,
  },

  pressed: { opacity: 0.7 },
});
