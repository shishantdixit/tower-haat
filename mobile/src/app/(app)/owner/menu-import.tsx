import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useItemActions, useItems } from '@/api/owner';
import { rupees } from '@/lib/format';
import { parseMenu } from '@/lib/menu-parse';
import { Button, Callout, Card, Check, Field, Row, Screen, Text, VegMark, colors } from '@/ui';

/** Builds the menu from the message the kitchen already posts on WhatsApp. */
export default function MenuImport() {
  const items = useItems();
  const actions = useItemActions();
  const [text, setText] = useState('');
  const [vegFlip, setVegFlip] = useState<Record<number, boolean>>({});
  const [skip, setSkip] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => parseMenu(text), [text]);
  const existing = new Set((items.data ?? []).map((i) => i.name.toLowerCase()));
  const chosen = parsed
    .map((d, i) => ({ ...d, isVeg: vegFlip[i] === undefined ? d.isVeg : vegFlip[i], index: i }))
    .filter((d) => !skip[d.index] && !existing.has(d.name.toLowerCase()));

  async function add() {
    setBusy(true);
    setError(null);
    let sort = items.data?.length ?? 0;
    try {
      for (const d of chosen) {
        await actions.save.mutateAsync({
          request: {
            name: d.name,
            description: d.description,
            price: d.price,
            isVeg: d.isVeg,
            dailyLimit: null,
            isAvailableToday: true,
            isHidden: false,
            sortOrder: ++sort,
          },
        });
      }
      router.replace('/owner/menu');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Paste your menu"
      back
      footer={
        parsed.length ? (
          <View style={{ gap: 8 }}>
            {error ? <Text color={colors.danger}>{error}</Text> : null}
            <Button title={`Add ${chosen.length} dishes`} size="large" busy={busy} disabled={chosen.length === 0} onPress={add} />
          </View>
        ) : undefined
      }
    >
      <Callout icon="clipboard">
        Copy your menu message from WhatsApp and paste it here. Each line with a price becomes a dish; check them below.
        You can add photos afterwards.
      </Callout>
      <Field
        value={text}
        onChangeText={setText}
        multiline
        placeholder={'Paneer thali - ₹150\nRajma chawal 120/-\nAloo paratha (2 pcs) Rs 90'}
        style={{ minHeight: 160 }}
      />
      {text && parsed.length === 0 ? (
        <Text muted>No dishes found yet. Each dish needs its price on the same line, like “Rajma chawal - 120”.</Text>
      ) : null}
      {parsed.length ? (
        <Card style={{ gap: 4 }}>
          <Text weight="bold" style={{ marginBottom: 6 }}>
            {parsed.length} dishes found · tap the mark to switch veg / non-veg
          </Text>
          {parsed.map((d, i) => {
            const isVeg = vegFlip[i] === undefined ? d.isVeg : vegFlip[i];
            const already = existing.has(d.name.toLowerCase());
            return (
              <Row key={i} gap={10} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: already ? 0.5 : 1 }}>
                <Check checked={!skip[i] && !already} onChange={(v) => !already && setSkip({ ...skip, [i]: !v })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable accessibilityLabel="Switch veg or non-veg" hitSlop={8} onPress={() => setVegFlip({ ...vegFlip, [i]: !isVeg })}>
                      <VegMark isVeg={isVeg} size={16} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text weight="semibold">{d.name}</Text>
                      {d.description ? (
                        <Text variant="small" muted>
                          {d.description}
                        </Text>
                      ) : null}
                      {already ? (
                        <Text variant="tiny" muted>
                          Already on your menu
                        </Text>
                      ) : null}
                    </View>
                    <Text weight="bold">{rupees(d.price)}</Text>
                  </View>
                </Check>
              </Row>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}
