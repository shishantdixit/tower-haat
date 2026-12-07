import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useMyKitchen } from '@/api/hooks';
import { useBusinessTypes, useSaveKitchen } from '@/api/owner';
import { Button, Card, Chip, Field, Picker, Row, Text, colors } from '@/ui';

/** B-01: what the kitchen is, its name and description, UPI ID, FSSAI number and WhatsApp number. */
export function KitchenForm({ mode }: { mode: 'register' | 'edit' }) {
  const current = useMyKitchen().data;
  const types = useBusinessTypes();
  const save = useSaveKitchen(mode);
  const editing = mode === 'edit' && current;

  const [typeId, setTypeId] = useState<string | null>(editing ? current.businessTypeId : null);
  const [categoryId, setCategoryId] = useState<string | null>(editing ? current.categoryId : null);
  const [name, setName] = useState(editing ? current.name : '');
  const [description, setDescription] = useState(editing ? (current.description ?? '') : '');
  const [upiId, setUpiId] = useState(editing ? (current.upiId ?? '') : '');
  const [fssai, setFssai] = useState(editing ? (current.fssaiNumber ?? '') : '');
  const [whatsApp, setWhatsApp] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Food is what KBK is for; it is chosen unless the person picks otherwise.
  const list = types.data ?? [];
  const type = list.find((t) => t.id === typeId) ?? (mode === 'register' ? list.find((t) => t.orderingEnabled) : undefined);
  const categories = (type?.categories ?? []).filter((c) => c.isActive);

  async function submit() {
    if (!type || !categoryId) {
      setError('Choose what kind of kitchen you run.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Enter your kitchen’s name.');
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({
        businessTypeId: type.id,
        categoryId,
        name: name.trim(),
        description: description.trim() || null,
        upiId: upiId.trim() || null,
        fssaiNumber: fssai.trim() || null,
        whatsAppPhone: whatsApp.trim() || null,
      });
      if (mode === 'register') {
        router.replace('/kitchen');
      } else {
        router.back();
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Card style={{ gap: 16 }}>
      {mode === 'register' ? (
        <View style={{ gap: 8 }}>
          <Text variant="small" weight="bold">
            What do you sell?
          </Text>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {list.map((t) => (
              <Chip
                key={t.id}
                label={t.name}
                on={type?.id === t.id}
                activeColor={colors.primary}
                onPress={() => {
                  setTypeId(t.id);
                  setCategoryId(null);
                }}
              />
            ))}
          </Row>
        </View>
      ) : null}
      <Picker
        label="Category"
        value={categoryId}
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
        onChange={setCategoryId}
      />
      <Field label="Kitchen name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Asha's Rasoi" />
      <Field
        label="About your kitchen"
        value={description}
        onChangeText={setDescription}
        maxLength={1000}
        multiline
        placeholder="What you cook, what makes it special, when to order"
      />
      <Field
        label="UPI ID (optional)"
        value={upiId}
        onChangeText={setUpiId}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="yourname@okaxis"
        hint="Customers pay you directly to this UPI ID. Leave empty for cash only."
      />
      {type?.orderingEnabled !== false ? (
        <Field
          label="FSSAI number (optional)"
          value={fssai}
          onChangeText={setFssai}
          keyboardType="number-pad"
          maxLength={14}
          hint="14 digits. Home food businesses need FSSAI registration."
        />
      ) : null}
      <Field
        label="WhatsApp number (optional)"
        value={whatsApp}
        onChangeText={setWhatsApp}
        keyboardType="phone-pad"
        placeholder={editing ? current.whatsAppPhone : 'Your mobile number'}
        hint="Customers chat with you here. Leave empty to use your mobile number."
      />
      {error ? <Text color={colors.danger}>{error}</Text> : null}
      <Button
        title={mode === 'register' ? 'Send for approval' : 'Save changes'}
        size="large"
        busy={save.isPending}
        onPress={submit}
      />
    </Card>
  );
}
