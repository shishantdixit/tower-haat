import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useDirectory } from '@/api/customer';
import { errorMessage } from '@/api/client';
import type { BusinessCard } from '@/api/types';
import { useSession } from '@/auth/session';
import { CartBar } from '@/components/cart-bar';
import { KitchenCard } from '@/components/kitchen-card';
import { greeting, indiaHour } from '@/lib/format';
import {
  Button,
  Callout,
  Chip,
  Empty,
  Icon,
  KitchenArt,
  MenuList,
  MenuRow,
  Row,
  Screen,
  SectionTitle,
  Skeleton,
  Text,
  colors,
  fonts,
  radius,
  shadow,
} from '@/ui';
import { Image } from 'expo-image';

function searchText(b: BusinessCard) {
  return [b.name, b.categoryName, b.description ?? '', ...b.dishes].join(' ').toLowerCase();
}

/** C-02: kitchens delivering to the customer's society first, then every other kitchen. */
export default function Home() {
  const user = useSession((s) => s.user);
  const directory = useDirectory();
  const [query, setQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [category, setCategory] = useState<string | null>(null);

  const matching = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (directory.data?.businesses ?? []).filter(
      (b) =>
        (!category || b.categoryId === category) &&
        (!vegOnly || b.isPureVeg) &&
        words.every((w) => searchText(b).includes(w)),
    );
  }, [directory.data, query, vegOnly, category]);

  if (!user?.profile) {
    return user?.isPlatformAdmin ? <Redirect href="/admin" /> : null;
  }

  const profile = user.profile;
  const food = matching.filter((b) => b.orderingEnabled);
  const deliverHere = food.filter((b) => b.deliversToYou);
  const elsewhere = food.filter((b) => !b.deliversToYou);
  const services = matching.filter((b) => !b.orderingEnabled && b.deliversToYou);
  const firstName = (user.name ?? '').split(' ')[0];
  const filtered = query || vegOnly || category;

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={directory.isRefetching} onRefresh={() => void directory.refetch()}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={styles.where}>
            <Icon name="map-pin" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text variant="tiny" muted>
                Delivering to
              </Text>
              <Row gap={2}>
                <Text weight="extrabold" numberOfLines={1}>
                  Tower {profile.tower}, Flat {profile.flat}
                </Text>
                <Icon name="chevron-down" size={16} />
              </Row>
              <Text variant="small" muted numberOfLines={1}>
                {profile.societyName}
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityLabel="Account"
            onPress={() => router.push('/account')}
            style={styles.avatar}
          >
            <Text weight="extrabold" color={colors.primary}>
              {firstName.charAt(0).toUpperCase() || '·'}
            </Text>
          </Pressable>
        </View>

        <View>
          <Text variant="title" style={{ fontSize: 26, lineHeight: 32 }}>
            {greeting(indiaHour())}
            {firstName ? `, ${firstName}` : ''}
          </Text>
          <Text muted>Fresh home food from kitchens near you</Text>
        </View>

        <View style={[styles.search, shadow.sm]}>
          <Icon name="search" size={20} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search kitchens or dishes"
            placeholderTextColor={colors.faint}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {query ? (
            <Pressable accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery('')}>
              <Icon name="x" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {directory.data?.businesses.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={styles.chips}>
            <Chip label="Pure veg" icon="leaf" on={vegOnly} activeColor={colors.green} onPress={() => setVegOnly(!vegOnly)} />
            <Chip label="All" on={!category} onPress={() => setCategory(null)} />
            {directory.data.categories.map((c) => (
              <Chip key={c.id} label={c.name} on={category === c.id} onPress={() => setCategory(category === c.id ? null : c.id)} />
            ))}
          </ScrollView>
        ) : null}

        {directory.isPending ? (
          <View style={{ gap: 16 }}>
            <Skeleton height={250} />
            <Skeleton height={250} />
          </View>
        ) : directory.isError ? (
          <Callout tone="danger" icon="wifi-off" title="Could not load kitchens" action={<Button title="Try again" size="small" kind="plain" onPress={() => void directory.refetch()} />}>
            {errorMessage(directory.error)}
          </Callout>
        ) : directory.data.businesses.length === 0 ? (
          <Empty
            icon="chef-hat"
            title="No kitchens yet"
            text="Do you cook or bake at home? Be the first kitchen your neighbours order from."
            action={<Button title="Start your kitchen" onPress={() => router.push('/owner/register')} />}
          />
        ) : (
          <>
            {deliverHere.length ? (
              <>
                <SectionTitle
                  right={
                    <Text variant="small" muted>
                      {deliverHere.length} {deliverHere.length === 1 ? 'kitchen' : 'kitchens'}
                    </Text>
                  }
                >
                  {`Delivers to ${profile.societyName}`}
                </SectionTitle>
                {deliverHere.map((b) => (
                  <KitchenCard key={b.id} kitchen={b} />
                ))}
              </>
            ) : !filtered ? (
              <Callout icon="info" title={`No kitchen delivers to ${profile.societyName} yet`}>
                Browse the kitchens below and ask them to deliver here. They see how many neighbours asked.
              </Callout>
            ) : null}

            {elsewhere.length ? (
              <>
                <SectionTitle>More kitchens</SectionTitle>
                <Text variant="small" muted style={{ marginTop: -8 }}>
                  They don’t deliver to {profile.societyName} yet. Ask them to.
                </Text>
                {elsewhere.map((b) => (
                  <KitchenCard key={b.id} kitchen={b} />
                ))}
              </>
            ) : null}

            {services.length ? (
              <>
                <SectionTitle>More from your society</SectionTitle>
                <MenuList>
                  {services.map((b, i) => (
                    <MenuRow
                      key={b.id}
                      icon="briefcase"
                      title={b.name}
                      subtitle={b.categoryName}
                      onPress={() => router.push(`/kitchens/${b.id}`)}
                      last={i === services.length - 1}
                      right={
                        <View style={styles.thumb}>
                          {b.coverPhotoUrl ? (
                            <Image source={b.coverPhotoUrl} style={{ width: '100%', height: '100%' }} />
                          ) : (
                            <KitchenArt name={b.name} initialSize={18} style={{ width: '100%', height: '100%' }} />
                          )}
                        </View>
                      }
                    />
                  ))}
                </MenuList>
              </>
            ) : null}

            {filtered && matching.length === 0 ? (
              <Empty
                icon="search"
                title="Nothing matches"
                text="Try another dish or clear the filters."
                action={
                  <Button
                    title="Clear filters"
                    kind="outline"
                    onPress={() => {
                      setQuery('');
                      setVegOnly(false);
                      setCategory(null);
                    }}
                  />
                }
              />
            ) : null}
          </>
        )}
      </Screen>
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  where: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, height: '100%', fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
  thumb: { width: 44, height: 44, borderRadius: 12, overflow: 'hidden' },
});
