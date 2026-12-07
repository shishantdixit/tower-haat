import { Image } from 'expo-image';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useMyKitchen } from '@/api/hooks';
import { useKitchenPhotos } from '@/api/owner';
import { Button, Callout, Icon, Pill, Row, Screen, Text, colors } from '@/ui';

const MAX = 6;

/** Kitchen photos: the first is the cover on the home screen. Resized on the phone before upload. */
export default function Photos() {
  const k = useMyKitchen().data;
  const photos = useKitchenPhotos();
  const list = k?.photos ?? [];

  const add = (source: 'library' | 'camera') =>
    photos.add.mutate(source, { onError: (e) => Alert.alert('Could not add the photo', errorMessage(e)) });

  const remove = (id: string) =>
    Alert.alert('Remove this photo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => photos.remove.mutate(id) },
    ]);

  return (
    <Screen title="Photos" subtitle={`${list.length} of ${MAX}`} back>
      <Callout icon="camera" title="Good photos bring orders">
        Show your best dishes in daylight. The first photo is your cover on the home screen.
      </Callout>
      <View style={styles.grid}>
        {list.map((p, i) => (
          <View key={p.id} style={styles.cell}>
            <Image source={p.url} style={StyleSheet.absoluteFill} contentFit="cover" />
            {i === 0 ? (
              <Pill tone="dark" style={styles.cover}>
                Cover
              </Pill>
            ) : null}
            <Pressable accessibilityLabel="Remove photo" onPress={() => remove(p.id)} style={styles.remove}>
              <Icon name="trash-2" size={16} color="#fff" />
            </Pressable>
          </View>
        ))}
      </View>
      {list.length < MAX ? (
        <Row gap={10}>
          <Button title="Take photo" kind="outline" icon="camera" style={{ flex: 1 }} busy={photos.add.isPending} onPress={() => add('camera')} />
          <Button title="From gallery" icon="image" style={{ flex: 1 }} busy={photos.add.isPending} onPress={() => add('library')} />
        </Row>
      ) : (
        <Text muted center>
          Remove a photo to add another.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '48.5%', aspectRatio: 4 / 3, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.border },
  cover: { position: 'absolute', left: 8, top: 8 },
  remove: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
});
