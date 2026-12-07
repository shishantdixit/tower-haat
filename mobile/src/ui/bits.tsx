import { LinearGradient } from 'expo-linear-gradient';
import { isValidElement, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './icon';
import { Text } from './text';
import { colors, radius, shadow, space } from './theme';

type Tone = 'neutral' | 'primary' | 'green' | 'amber' | 'danger' | 'dark';

const tones: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surface2, fg: colors.muted },
  primary: { bg: colors.primarySoft, fg: colors.primaryStrong },
  green: { bg: colors.greenSoft, fg: colors.green },
  amber: { bg: colors.amberSoft, fg: colors.amber },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  dark: { bg: 'rgba(28,27,31,0.78)', fg: '#fff' },
};

export function Pill({
  children,
  tone = 'neutral',
  icon,
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={12} color={t.fg} /> : null}
      <Text variant="tiny" weight="bold" color={t.fg}>
        {children}
      </Text>
    </View>
  );
}

export function Chip({
  label,
  on,
  onPress,
  icon,
  activeColor = colors.text,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
  icon?: IconName;
  activeColor?: string;
}) {
  const fg = on ? '#fff' : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={[
        styles.chip,
        shadow.sm,
        on && { backgroundColor: activeColor, borderColor: activeColor },
      ]}
    >
      {icon ? <Icon name={icon} size={15} color={on ? '#fff' : colors.green} /> : null}
      <Text variant="small" weight="semibold" color={fg}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Callout({
  icon = 'info',
  tone = 'primary',
  title,
  children,
  action,
}: {
  icon?: IconName;
  tone?: Exclude<Tone, 'dark'>;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const t = tones[tone];
  return (
    <View style={[styles.callout, { backgroundColor: t.bg }]}>
      <Icon name={icon} size={20} color={tone === 'neutral' ? colors.muted : t.fg} />
      <View style={styles.flex}>
        {title ? <Text weight="bold">{title}</Text> : null}
        {children === undefined || children === null || isValidElement(children) ? (
          children
        ) : (
          <Text variant="small" muted>
            {children}
          </Text>
        )}
        {action ? <View style={{ marginTop: space.sm }}>{action}</View> : null}
      </View>
    </View>
  );
}

export function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyArt}>
        <Icon name={icon} size={32} color={colors.primary} />
      </View>
      <Text variant="heading" center>
        {title}
      </Text>
      {text ? (
        <Text muted center style={{ maxWidth: 300 }}>
          {text}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: space.sm }}>{action}</View> : null}
    </View>
  );
}

export function Skeleton({ height, style }: { height: number; style?: ViewStyle }) {
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[styles.skeleton, { height, opacity }, style]} />;
}

/** The Indian veg / non-veg mark: a green or brown dot in a square. */
export function VegMark({ isVeg, size = 14 }: { isVeg: boolean | null; size?: number }) {
  if (isVeg === null) {
    return null;
  }
  const color = isVeg ? colors.green : '#9A3412';
  return (
    <View
      accessibilityLabel={isVeg ? 'Veg' : 'Non-veg'}
      style={[styles.veg, { width: size, height: size, borderColor: color }]}
    >
      <View
        style={{ width: size / 2.4, height: size / 2.4, borderRadius: size, backgroundColor: color }}
      />
    </View>
  );
}

const PALETTES: [string, string][] = [
  ['#FF8A5B', '#E4572E'],
  ['#FFB547', '#F07B1D'],
  ['#F6A07A', '#C8431C'],
  ['#E9C46A', '#D1842F'],
  ['#F28482', '#C1374F'],
  ['#9BC88B', '#3F8F4F'],
  ['#C3A0E8', '#7B4BB5'],
  ['#86C5DA', '#2F7C9B'],
];

export function paletteFor(name: string): [string, string] {
  let hash = 0;
  for (const ch of name) {
    hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

/** Stands in for a missing photo: a warm gradient picked from the name, with its initial. */
export function KitchenArt({
  name,
  style,
  initialSize = 44,
}: {
  name: string;
  style?: StyleProp<ViewStyle>;
  initialSize?: number;
}) {
  return (
    <LinearGradient
      colors={paletteFor(name)}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.art, style]}
    >
      <Text weight="extrabold" color="#fff" style={{ fontSize: initialSize, lineHeight: initialSize * 1.2 }}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
      <View style={styles.artMark}>
        <Icon name="silverware-fork-knife" size={initialSize * 2.2} color="rgba(255,255,255,0.18)" />
      </View>
    </LinearGradient>
  );
}

export function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
  danger,
  right,
  last,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: ReactNode;
  last?: boolean;
}) {
  const fg = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, !last && styles.menuDivider, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={20} color={danger ? colors.danger : colors.muted} />
      <View style={styles.flex}>
        <Text weight="semibold" color={fg}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" muted>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress && !danger ? <Icon name="chevron-right" size={18} color={colors.faint} /> : null)}
    </Pressable>
  );
}

export function MenuList({ children }: { children: ReactNode }) {
  return <View style={[styles.menuList, shadow.sm]}>{children}</View>;
}

export function Divider({ dashed }: { dashed?: boolean }) {
  return <View style={[styles.divider, dashed && { borderStyle: 'dashed' }]} />;
}

export function Row({
  children,
  gap = space.sm,
  style,
}: {
  children: ReactNode;
  gap?: number;
  style?: ViewStyle;
}) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  callout: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.md + 2,
    borderRadius: radius.lg,
  },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: 40, paddingHorizontal: space.xl },
  emptyArt: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
    backgroundColor: colors.primarySoft,
  },
  skeleton: { borderRadius: radius.lg, backgroundColor: '#ECEAE6' },
  veg: { borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  art: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artMark: { position: 'absolute', right: '-6%', bottom: '-18%' },
  menuList: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 58,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
  },
  menuDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginVertical: space.sm },
});
