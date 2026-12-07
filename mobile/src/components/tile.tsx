import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Pill, Row, Text, colors, radius, shadow, type IconName } from '@/ui';

/** A square shortcut on the kitchen and admin dashboards. */
export function Tile({ icon, title, text, href, badge }: { icon: IconName; title: string; text: string; href: Href; badge?: string }) {
  return (
    <Pressable onPress={() => router.push(href)} style={({ pressed }) => [styles.tile, shadow.sm, pressed && { opacity: 0.8 }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Icon name={icon} size={24} color={colors.primary} />
        {badge ? <Pill tone="primary">{badge}</Pill> : null}
      </Row>
      <Text weight="extrabold">{title}</Text>
      <Text variant="tiny" muted>
        {text}
      </Text>
    </Pressable>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <View style={styles.tiles}>{children}</View>;
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48.5%',
    gap: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
});
