import * as Haptics from 'expo-haptics';
import { forwardRef, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch as RNSwitch,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Icon, type IconName } from './icon';
import { Text } from './text';
import { colors, fonts, radius, space } from './theme';

type FieldProps = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string | null;
  left?: ReactNode;
  containerStyle?: ViewStyle;
};

/** A labelled text box. 16px text so iOS does not zoom, 48px tall for thumbs. */
export const Field = forwardRef<TextInputInstance, FieldProps>(function Field(
  { label, hint, error, left, containerStyle, style, multiline, ...rest },
  ref,
) {
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Text variant="small" weight="bold">
          {label}
        </Text>
      ) : null}
      <View style={[styles.box, multiline && styles.multi, error ? { borderColor: colors.danger } : null]}>
        {left}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.faint}
          multiline={multiline}
          style={[styles.input, multiline && { textAlignVertical: 'top', minHeight: 72 }, style]}
          {...rest}
        />
      </View>
      {error ? (
        <Text variant="small" color={colors.danger}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" muted>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/** Equal choices in one row, like a segmented control. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Text variant="small" weight="bold" color={on ? colors.text : colors.muted}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A choice drawn as a card with an icon, text and a radio dot. */
export function OptionCard({
  icon,
  title,
  subtitle,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.option, selected && styles.optionOn]}
    >
      <Icon name={icon} size={24} color={selected ? colors.primary : colors.muted} />
      <View style={{ flex: 1 }}>
        <Text weight="bold">{title}</Text>
        {subtitle ? (
          <Text variant="small" muted>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.radio, selected && styles.radioOn]} />
    </Pressable>
  );
}

/** − n + for quantities. */
export function Stepper({
  value,
  onChange,
  max,
  solid,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  max?: number;
  solid?: boolean;
  label?: string;
}) {
  const fg = solid ? '#fff' : colors.primary;
  const tap = (next: number) => {
    void Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };
  return (
    <View
      accessibilityLabel={label ? `${label} quantity` : undefined}
      style={[styles.stepper, solid ? { backgroundColor: colors.green, borderColor: colors.green } : null]}
    >
      <Pressable accessibilityLabel="Fewer" hitSlop={6} onPress={() => tap(value - 1)} style={styles.stepBtn}>
        <Icon name="minus" size={16} color={fg} />
      </Pressable>
      <Text weight="extrabold" color={fg} style={{ minWidth: 22, textAlign: 'center' }}>
        {value}
      </Text>
      <Pressable
        accessibilityLabel="More"
        hitSlop={6}
        disabled={max !== undefined && value >= max}
        onPress={() => tap(value + 1)}
        style={[styles.stepBtn, max !== undefined && value >= max && { opacity: 0.4 }]}
      >
        <Icon name="plus" size={16} color={fg} />
      </Pressable>
    </View>
  );
}

export function Switch({
  value,
  onChange,
  disabled,
  label,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <RNSwitch
      accessibilityLabel={label}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
      trackColor={{ true: colors.green, false: colors.faint }}
      thumbColor="#fff"
      ios_backgroundColor={colors.faint}
    />
  );
}

export function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.check}
    >
      <View style={[styles.box20, checked && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {checked ? <Icon name="check" size={14} color="#fff" /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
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
  multi: { alignItems: 'flex-start', paddingVertical: 10 },
  input: {
    flex: 1,
    minHeight: 46,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: colors.bg },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  segmentOn: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.faint },
  radioOn: { borderWidth: 6, borderColor: colors.primary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  stepBtn: { width: 34, height: '100%', alignItems: 'center', justifyContent: 'center' },
  check: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  box20: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
