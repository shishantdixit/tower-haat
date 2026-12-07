import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useItemActions, useItems } from '@/api/owner';
import type { OwnerItem } from '@/api/types';
import { Button, Card, CardTitle, Field, Row, Screen, Segmented, Skeleton, Switch, Text, colors } from '@/ui';

type Veg = 'veg' | 'nonveg' | 'none';

/** B-03: add or edit a dish: name, price, veg mark, daily limit, availability and photo. */
export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems();
  const isNew = id === 'new';
  const item = isNew ? null : items.data?.find((i) => i.id === id);

  if (!isNew && !item) {
    return (
      <Screen title="Dish" back>
        <Skeleton height={300} />
      </Screen>
    );
  }
  return <ItemForm key={item?.id ?? 'new'} item={item ?? null} nextSort={(items.data?.length ?? 0) + 1} />;
}

function ItemForm({ item, nextSort }: { item: OwnerItem | null; nextSort: number }) {
  const actions = useItemActions();
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [veg, setVeg] = useState<Veg>(item?.isVeg === true ? 'veg' : item?.isVeg === false ? 'nonveg' : 'veg');
  const [limit, setLimit] = useState(item?.dailyLimit != null ? String(item.dailyLimit) : '');
  const [available, setAvailable] = useState(item?.isAvailableToday ?? true);
  const [hidden, setHidden] = useState(item?.isHidden ?? false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const amount = Number(price);
    const daily = limit.trim() ? Number(limit) : null;
    if (name.trim().length < 2) {
      setError('Enter the dish name.');
      return;
    }
    if (!price || Number.isNaN(amount) || amount <= 0) {
      setError('Enter a price in rupees.');
      return;
    }
    if (daily !== null && (!Number.isInteger(daily) || daily < 1)) {
      setError('The daily limit is a whole number, or leave it empty.');
      return;
    }
    setError(null);
    try {
      const saved = await actions.save.mutateAsync({
        id: item?.id,
        request: {
          name: name.trim(),
          description: description.trim() || null,
          price: amount,
          isVeg: veg === 'none' ? null : veg === 'veg',
          dailyLimit: daily,
          isAvailableToday: available,
          isHidden: hidden,
          sortOrder: item?.sortOrder ?? nextSort,
        },
      });
      if (item) {
        router.back();
      } else {
        router.replace(`/owner/item/${saved.id}`);
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const remove = () =>
    Alert.alert('Delete this dish?', 'Past orders keep their copy of it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          item &&
          actions.remove.mutate(item.id, {
            onSuccess: () => router.back(),
            onError: (e) => Alert.alert('Could not delete', errorMessage(e)),
          }),
      },
    ]);

  const photo = (source: 'library' | 'camera') =>
    item && actions.photo.mutate({ id: item.id, source }, { onError: (e) => Alert.alert('Could not add the photo', errorMessage(e)) });

  return (
    <Screen
      title={item ? 'Edit dish' : 'Add dish'}
      back
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text color={colors.danger}>{error}</Text> : null}
          <Button title={item ? 'Save' : 'Add and continue'} size="large" busy={actions.save.isPending} onPress={save} />
        </View>
      }
    >
      {item ? (
        <Card style={{ gap: 12 }}>
          <CardTitle icon="camera">Photo</CardTitle>
          {item.photoUrl ? (
            <Image source={item.photoUrl} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 14 }} contentFit="cover" />
          ) : (
            <Text variant="small" muted>
              Dishes with photos get more orders.
            </Text>
          )}
          <Row gap={10}>
            <Button title="Camera" kind="outline" icon="camera" size="small" style={{ flex: 1 }} busy={actions.photo.isPending} onPress={() => photo('camera')} />
            <Button title="Gallery" kind="outline" icon="image" size="small" style={{ flex: 1 }} busy={actions.photo.isPending} onPress={() => photo('library')} />
            {item.photoUrl ? (
              <Button title="Remove" kind="danger" size="small" onPress={() => actions.removePhoto.mutate(item.id)} />
            ) : null}
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: 14 }}>
        <Field label="Dish name" value={name} onChangeText={setName} maxLength={100} placeholder="e.g. Special veg thali" />
        <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline maxLength={300} placeholder="What's in it, how much it serves" />
        <Field label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="160" />
        <View style={{ gap: 6 }}>
          <Text variant="small" weight="bold">
            Veg or non-veg
          </Text>
          <Segmented<Veg>
            value={veg}
            onChange={setVeg}
            options={[
              { value: 'veg', label: 'Veg' },
              { value: 'nonveg', label: 'Non-veg' },
              { value: 'none', label: 'Not food' },
            ]}
          />
        </View>
        <Field
          label="Daily limit (optional)"
          value={limit}
          onChangeText={setLimit}
          keyboardType="number-pad"
          placeholder="No limit"
          hint="After this many today, it shows as sold out."
        />
        <Row gap={12}>
          <View style={{ flex: 1 }}>
            <Text weight="semibold">Available today</Text>
            <Text variant="small" muted>
              Turn off when you can’t make it today
            </Text>
          </View>
          <Switch value={available} onChange={setAvailable} label="Available today" />
        </Row>
        <Row gap={12}>
          <View style={{ flex: 1 }}>
            <Text weight="semibold">Hide from menu</Text>
            <Text variant="small" muted>
              Keep it for later without showing it
            </Text>
          </View>
          <Switch value={hidden} onChange={setHidden} label="Hide from menu" />
        </Row>
      </Card>

      {item ? <Button title="Delete dish" kind="danger" icon="trash-2" busy={actions.remove.isPending} onPress={remove} /> : null}
    </Screen>
  );
}
