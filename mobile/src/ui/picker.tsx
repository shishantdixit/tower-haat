import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from './icon';
import { Text } from './text';
import { colors, fonts, radius, space } from './theme';

export type PickerOption = { value: string; label: string; detail?: string };

/** A field that opens a searchable full-screen list, for societies, towers and flats. */
export function Picker({
  label,
  placeholder = 'Choose',
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  placeholder?: string;
  value: string | null;
  options: PickerOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => `${o.label} ${o.detail ?? ''}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text variant="small" weight="bold">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.field, disabled && { backgroundColor: colors.surface2 }]}
      >
        <Text color={selected ? colors.text : colors.faint} numberOfLines={1} style={{ flex: 1 }}>
          {selected?.label ?? placeholder}
        </Text>
        {!disabled ? <Icon name="chevron-down" size={18} color={colors.muted} /> : null}
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.head}>
            <Text variant="title" style={{ flex: 1 }}>
              {label}
            </Text>
            <Pressable accessibilityLabel="Close" hitSlop={10} onPress={() => setOpen(false)}>
              <Icon name="x" size={24} />
            </Pressable>
          </View>
          {options.length > 8 ? (
            <View style={styles.search}>
              <Icon name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor={colors.faint}
                style={styles.searchInput}
              />
            </View>
          ) : null}
          <FlatList
            data={shown}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                  setQuery('');
                }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface2 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text weight="semibold">{item.label}</Text>
                  {item.detail ? (
                    <Text variant="small" muted>
                      {item.detail}
                    </Text>
                  ) : null}
                </View>
                {item.value === value ? <Icon name="check" color={colors.primary} /> : null}
              </Pressable>
            )}
            ListEmptyComponent={
              <Text muted center style={{ padding: space.xl }}>
                Nothing found.
              </Text>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  sheet: { flex: 1, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'center', padding: space.lg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
  },
  searchInput: { flex: 1, height: 46, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
