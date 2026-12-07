import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './icon';
import { Text } from './text';
import { colors, radius } from './theme';

type Kind = 'primary' | 'green' | 'dark' | 'outline' | 'plain' | 'danger' | 'ghost' | 'add';

const look: Record<Kind, { bg: string; border: string; fg: string }> = {
  primary: { bg: colors.primary, border: colors.primary, fg: '#fff' },
  green: { bg: colors.green, border: colors.green, fg: '#fff' },
  dark: { bg: colors.text, border: colors.text, fg: '#fff' },
  outline: { bg: colors.surface, border: colors.primary, fg: colors.primary },
  plain: { bg: colors.surface, border: colors.border, fg: colors.text },
  danger: { bg: colors.surface, border: colors.border, fg: colors.danger },
  ghost: { bg: 'transparent', border: 'transparent', fg: colors.primary },
  /** The ADD button on a dish. */
  add: { bg: colors.surface, border: colors.border, fg: colors.green },
};

type Props = {
  title: string;
  onPress?: () => void;
  kind?: Kind;
  size?: 'small' | 'normal' | 'large';
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Shown at the far right, e.g. the order total on "Place order". */
  trailing?: string;
  testID?: string;
};

export function Button({
  title,
  onPress,
  kind = 'primary',
  size = 'normal',
  icon,
  iconRight,
  disabled,
  busy,
  style,
  trailing,
  testID,
}: Props) {
  const l = look[kind];
  const height = size === 'small' ? 36 : size === 'large' ? 54 : 48;
  const off = disabled || busy;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => {
        if (kind === 'primary' || kind === 'green') {
          void Haptics.selectionAsync().catch(() => undefined);
        }
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          backgroundColor: l.bg,
          borderColor: l.border,
          paddingHorizontal: size === 'small' ? 12 : 18,
          borderRadius: size === 'large' ? radius.md : radius.sm + 2,
          opacity: off ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          justifyContent: trailing ? 'space-between' : 'center',
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {busy ? (
          <ActivityIndicator color={l.fg} size="small" />
        ) : icon ? (
          <Icon name={icon} size={size === 'small' ? 16 : 18} color={l.fg} />
        ) : null}
        <Text
          variant={size === 'small' ? 'small' : 'subheading'}
          weight={size === 'small' ? 'bold' : 'extrabold'}
          color={l.fg}
        >
          {title}
        </Text>
        {iconRight ? <Icon name={iconRight} size={18} color={l.fg} /> : null}
      </View>
      {trailing ? (
        <Text variant="subheading" weight="extrabold" color={l.fg}>
          {trailing}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
