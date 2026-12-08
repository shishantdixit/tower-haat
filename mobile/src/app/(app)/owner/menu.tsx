import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useItemActions, useItems } from '@/api/owner';
import { rupees } from '@/lib/format';
import { Button, Callout, Card, Empty, KitchenArt, Pill, Row, Screen, Skeleton, Switch, Text, VegMark } from '@/ui';

/** B-03: the menu, with a one-tap "available today" switch per dish. */
export default function Menu() {
  const items = useItems();
  const actions = useItemActions();
  const list = items.data ?? [];

  return (
    <Screen
      title="Menu"
      back
      right={<Button title="Add dish" icon="plus" size="small" onPress={() => router.push('/owner/item/new')} />}
      refreshing={items.isRefetching}
      onRefresh={() => void items.refetch()}
    >
      {items.isPending ? (
        <Skeleton height={300} />
      ) : items.isError ? (
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(items.error)}
        </Callout>
      ) : list.length === 0 ? (
        <Empty
          icon="list"
          title="Add your first dish"
          text="Paste the menu you post on WhatsApp, or add dishes one by one."
          action={
            <View style={{ gap: 10 }}>
              <Button title="Paste menu from WhatsApp" icon="clipboard" onPress={() => router.push('/owner/menu-import')} />
              <Button title="Add one dish" kind="plain" onPress={() => router.push('/owner/item/new')} />
            </View>
          }
        />
      ) : (
        <>
          <Text variant="small" muted>
            Switch a dish off when it is not available today. Tap a dish to edit it.
          </Text>
          <Button title="Paste more dishes from WhatsApp" icon="clipboard" kind="plain" size="small" onPress={() => router.push('/owner/menu-import')} />
          {list.map((item) => {
            const off = item.isHidden || !item.isAvailableToday;
            return (
              <Card key={item.id} style={{ paddingVertical: 10, paddingLeft: 10 }}>
                <Row gap={12}>
                  <Pressable onPress={() => router.push(`/owner/item/${item.id}`)} style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center', opacity: off ? 0.5 : 1 }}>
                    <View style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden' }}>
                      {item.photoUrl ? (
                        <Image source={item.photoUrl} style={{ width: '100%', height: '100%' }} />
                      ) : (
                        <KitchenArt name={item.name} initialSize={24} style={{ width: '100%', height: '100%' }} />
                      )}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row gap={6}>
                        <VegMark isVeg={item.isVeg} />
                        <Text weight="bold" numberOfLines={1} style={{ flex: 1 }}>
                          {item.name}
                        </Text>
                      </Row>
                      <Text variant="small">
                        <Text variant="small" weight="bold">
                          {rupees(item.price)}
                        </Text>
                        {item.dailyLimit !== null ? `  ·  ${item.soldToday}/${item.dailyLimit} sold today` : ''}
                      </Text>
                      {item.isHidden ? <Pill>Hidden from menu</Pill> : item.isSoldOut ? <Pill tone="danger">Sold out</Pill> : null}
                    </View>
                  </Pressable>
                  <Switch
                    value={item.isAvailableToday}
                    label={`${item.name} available today`}
                    disabled={actions.setAvailable.isPending}
                    onChange={(available) =>
                      actions.setAvailable.mutate(
                        { id: item.id, available },
                        { onError: (e) => Alert.alert('Could not change', errorMessage(e)) },
                      )
                    }
                  />
                </Row>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
