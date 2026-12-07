import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './icon';
import { Text } from './text';
import { colors, radius, shadow, space } from './theme';

type ScreenProps = {
  children: ReactNode;
  /** Title row with a back button; leave out for tab roots that draw their own top. */
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  /** Pinned under the content, e.g. "Place order". */
  footer?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
  /** Draw under the status bar (for photo headers). */
  edgeToEdge?: boolean;
  contentStyle?: ViewStyle;
};

/** A screen: safe areas, optional header, scrolling with pull to refresh, optional footer. */
export function Screen({
  children,
  title,
  subtitle,
  back,
  right,
  footer,
  scroll = true,
  refreshing,
  onRefresh,
  padded = true,
  edgeToEdge,
  contentStyle,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const body = (
    <View style={[padded && styles.padded, { gap: space.lg }, contentStyle]}>{children}</View>
  );
  return (
    <SafeAreaView
      style={styles.root}
      edges={edgeToEdge ? ['left', 'right'] : ['top', 'left', 'right']}
    >
      {title ? <Header title={title} subtitle={subtitle} back={back} right={right} /> : null}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={{ paddingBottom: footer ? space.lg : insets.bottom + 96 }}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={!!refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              ) : undefined
            }
          >
            {body}
          </ScrollView>
        ) : (
          <View style={styles.flex}>{body}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Header({
  title,
  subtitle,
  back = true,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      {back ? <BackButton /> : null}
      <View style={styles.flex}>
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" muted numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function BackButton({ floating }: { floating?: boolean }) {
  return (
    <RoundButton
      icon="chevron-left"
      label="Back"
      floating={floating}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
  floating,
  color = colors.text,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onPress: () => void;
  floating?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.round,
        floating ? shadow.md : { borderWidth: 1, borderColor: colors.border },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

export function Card({
  children,
  style,
  onPress,
  tone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Highlight a card that needs attention. */
  tone?: 'primary' | 'green';
}) {
  const toneStyle =
    tone === 'primary'
      ? { borderColor: colors.primary, borderWidth: 1.5 }
      : tone === 'green'
        ? { borderColor: colors.green, borderWidth: 1.5 }
        : null;
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, shadow.sm, toneStyle, style, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, shadow.sm, toneStyle, style]}>{children}</View>;
}

export function CardTitle({
  icon,
  children,
  right,
}: {
  icon?: Parameters<typeof Icon>[0]['name'];
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={styles.cardTitle}>
      {icon ? <Icon name={icon} size={18} color={colors.muted} /> : null}
      <Text variant="subheading" weight="extrabold" style={styles.flex}>
        {children}
      </Text>
      {right}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="heading">{children}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  padded: { padding: space.lg },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  round: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  card: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.85 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  section: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: space.sm,
  },
});
