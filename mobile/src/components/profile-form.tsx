import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { api, errorMessage } from '@/api/client';
import type { SaveProfileRequest, Society, Tower } from '@/api/types';
import { saveProfile, useReturnTo, useSession } from '@/auth/session';
import { Button, Callout, Card, Check, Field, Picker, Row, Text, colors } from '@/ui';
import { router, type Href } from 'expo-router';

/** Mirrors the API's checks so mistakes show without a round trip. */
export function validateProfile(request: SaveProfileRequest, isEdit: boolean): string | null {
  if (request.name.length < 2) {
    return 'Enter your name.';
  }
  if (!request.societyId) {
    return 'Choose your society.';
  }
  if (!request.flatId && !(request.manualTower && request.manualFlat)) {
    return 'Pick your tower and flat.';
  }
  if (!isEdit && !request.consent) {
    return 'Please agree to share your details with kitchens you order from.';
  }
  return null;
}

/** Name, society, tower and flat (C-01); consent is asked once, at sign-up. */
export function ProfileForm({ mode, onSaved }: { mode: 'signup' | 'edit'; onSaved?: () => void }) {
  const isEdit = mode === 'edit';
  const user = useSession((s) => s.user);
  const profile = user?.profile ?? null;

  const [name, setName] = useState(user?.name ?? '');
  const [societyId, setSocietyId] = useState<string | null>(profile?.societyId ?? null);
  const [towerId, setTowerId] = useState<string | null>(null);
  const [flatId, setFlatId] = useState<string | null>(profile?.flatId ?? null);
  const [manual, setManual] = useState(!!profile && !profile.flatId);
  const [manualTower, setManualTower] = useState(profile && !profile.flatId ? profile.tower : '');
  const [manualFlat, setManualFlat] = useState(profile && !profile.flatId ? profile.flat : '');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const societies = useQuery({ queryKey: ['societies'], queryFn: () => api.get<Society[]>('/api/societies', { auth: false }) });
  const chosenSociety = societyId ?? (societies.data?.length === 1 ? societies.data[0].id : null);
  const towers = useQuery({
    queryKey: ['towers', chosenSociety],
    queryFn: () => api.get<Tower[]>(`/api/societies/${chosenSociety}/towers`, { auth: false }),
    enabled: !!chosenSociety,
  });

  // With one society to choose from, it is chosen; when editing, the saved flat's tower is.
  const society = chosenSociety;
  const towerList = useMemo(() => towers.data ?? [], [towers.data]);
  const tower = towerId ?? (flatId ? (towerList.find((t) => t.flats.some((f) => f.id === flatId))?.id ?? null) : null);
  const typing = manual || (towers.isSuccess && towerList.length === 0);
  const flats = useMemo(() => towerList.find((t) => t.id === tower)?.flats ?? [], [towerList, tower]);

  async function save() {
    const request: SaveProfileRequest = {
      name: name.trim(),
      societyId: society ?? '',
      flatId: typing ? null : flatId,
      manualTower: typing ? manualTower.trim() : null,
      manualFlat: typing ? manualFlat.trim() : null,
      consent,
    };
    const problem = validateProfile(request, isEdit);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await saveProfile(request);
      if (isEdit) {
        setSaved(true);
        onSaved?.();
      } else {
        const back = useReturnTo.getState().path;
        useReturnTo.getState().set(null);
        router.replace((back ?? '/') as Href);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: 16 }}>
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" maxLength={80} placeholder="e.g. Ravi Kumar" />

      <Picker
        label="Society"
        value={society}
        disabled={isEdit}
        options={(societies.data ?? []).map((s) => ({ value: s.id, label: s.name, detail: s.city }))}
        onChange={(id) => {
          setSocietyId(id);
          setTowerId(null);
          setFlatId(null);
        }}
      />

      {typing ? (
        <>
          {towers.isSuccess && towerList.length === 0 ? (
            <Text variant="small" muted>
              The flat list for this society is not ready yet. Please type yours.
            </Text>
          ) : null}
          <Row gap={12}>
            <Field label="Tower" value={manualTower} onChangeText={setManualTower} maxLength={50} containerStyle={{ flex: 1 }} />
            <Field label="Flat" value={manualFlat} onChangeText={setManualFlat} maxLength={20} containerStyle={{ flex: 1 }} />
          </Row>
        </>
      ) : (
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <Picker
            label="Tower"
            value={tower}
            disabled={!society}
            options={towerList.map((t) => ({ value: t.id, label: t.name }))}
            onChange={(id) => {
              setTowerId(id);
              setFlatId(null);
            }}
          />
          <Picker
            label="Flat"
            value={flatId}
            disabled={!tower}
            options={flats.map((f) => ({ value: f.id, label: f.number }))}
            onChange={setFlatId}
          />
        </Row>
      )}

      {towerList.length > 0 ? (
        <Check checked={manual} onChange={setManual}>
          <Text>My flat is not in the list</Text>
        </Check>
      ) : null}

      {!isEdit ? (
        <Check checked={consent} onChange={setConsent}>
          <Text variant="small">
            I agree that KBK may use my name, phone number, tower and flat to deliver my orders, and share them only
            with kitchens I order from. See the{' '}
            <Text variant="small" weight="bold" color={colors.primary} onPress={() => router.push('/legal/privacy')}>
              privacy notice
            </Text>
            .
          </Text>
        </Check>
      ) : null}

      {error ? <Text color={colors.danger}>{error}</Text> : null}
      {saved ? <Callout tone="green" icon="check-circle" title="Saved" /> : null}
      <View>
        <Button title={isEdit ? 'Save changes' : 'Start ordering'} size="large" busy={busy} onPress={save} />
      </View>
    </Card>
  );
}
