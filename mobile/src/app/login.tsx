import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/api/client';
import { needsSignup, requestOtp, useReturnTo, verifyOtp } from '@/auth/session';
import { Brand, Button, Callout, Field, Icon, Row, Text, colors, fonts } from '@/ui';

/** C-01: mobile number, then the 6-digit code. */
export default function Login() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeInput = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (resendIn <= 0) {
      return;
    }
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const digits = phone.replace(/\D/g, '');
  const phoneOk = digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      const sent = await requestOtp(digits);
      setDevCode(sent.developmentCode);
      setCode('');
      setStep('code');
      setResendIn(sent.resendAfterSeconds);
      setTimeout(() => codeInput.current?.focus(), 300);
    });

  const verify = (value = code) =>
    run(async () => {
      const user = await verifyOtp(digits, value);
      const back = useReturnTo.getState().path;
      if (back && !needsSignup(user)) {
        useReturnTo.getState().set(null);
        router.replace(back as Href);
      } else {
        router.replace('/');
      }
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <LinearGradient
          colors={['#F0703F', '#E4572E', '#B8361A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 28 }]}
        >
          <Brand size={46} light />
          <Text variant="hero" color="#fff" style={styles.headline}>
            Ghar ka khana,{'\n'}aapki society mein
          </Text>
          <Text color="rgba(255,255,255,0.92)">
            Order home-cooked meals, snacks and cakes from home chefs near you. Or cook and earn.
          </Text>
          <View style={styles.perks}>
            <Perk icon="chef-hat" text="Home chefs in your society" />
            <Perk icon="moped" text="Delivered to your flat" />
            <Perk icon="qrcode" text="Pay the kitchen by UPI or cash" />
          </View>
        </LinearGradient>

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          {step === 'phone' ? (
            <View style={{ gap: 16 }}>
              <View>
                <Text variant="title">Sign in or sign up</Text>
                <Text muted>We’ll send a 6-digit code to your mobile.</Text>
              </View>
              <Field
                testID="phone"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                placeholder="Mobile number"
                maxLength={14}
                left={<Text weight="bold">+91</Text>}
                style={{ fontSize: 18, fontFamily: fonts.semibold }}
                returnKeyType="next"
                onSubmitEditing={() => phoneOk && void send()}
              />
              {error ? <Text color={colors.danger}>{error}</Text> : null}
              <Button title="Get code" iconRight="arrow-right" size="large" disabled={!phoneOk} busy={busy} onPress={send} />
            </View>
          ) : (
            <View style={{ gap: 16 }}>
              <View>
                <Text variant="title">Enter the code</Text>
                <Row>
                  <Text muted>Sent to +91 {digits.slice(-10)} · </Text>
                  <Text weight="bold" color={colors.primary} onPress={() => setStep('phone')}>
                    Change
                  </Text>
                </Row>
              </View>
              {devCode ? (
                <Callout tone="amber" title={`Your code is ${devCode}`}>
                  SMS is not set up yet, so the code is shown here.
                </Callout>
              ) : null}
              <TextInput
                ref={codeInput}
                testID="code"
                value={code}
                onChangeText={(v) => {
                  const clean = v.replace(/\D/g, '').slice(0, 6);
                  setCode(clean);
                  if (clean.length === 6) {
                    void verify(clean);
                  }
                }}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                maxLength={6}
                placeholder="••••••"
                placeholderTextColor={colors.faint}
                style={styles.code}
                accessibilityLabel="6-digit code"
              />
              {error ? <Text color={colors.danger}>{error}</Text> : null}
              <Button title="Verify and continue" size="large" disabled={code.length !== 6} busy={busy} onPress={() => verify()} />
              <Text
                center
                weight="bold"
                color={resendIn > 0 ? colors.faint : colors.primary}
                onPress={resendIn > 0 || busy ? undefined : send}
              >
                {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
              </Text>
            </View>
          )}
          <Text variant="small" muted center style={{ marginTop: 28 }}>
            By continuing you agree to the{' '}
            <Text variant="small" weight="bold" color={colors.primary} onPress={() => router.push('/legal/terms')}>
              terms of use
            </Text>{' '}
            and{' '}
            <Text variant="small" weight="bold" color={colors.primary} onPress={() => router.push('/legal/privacy')}>
              privacy notice
            </Text>
            .
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Perk({ icon, text }: { icon: Parameters<typeof Icon>[0]['name']; text: string }) {
  return (
    <Row gap={10}>
      <Icon name={icon} size={18} color="#fff" />
      <Text weight="semibold" color="#fff">
        {text}
      </Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 24, paddingBottom: 56 },
  headline: { marginTop: 28, marginBottom: 10, fontSize: 32, lineHeight: 38 },
  perks: { gap: 8, marginTop: 22 },
  sheet: {
    flex: 1,
    marginTop: -28,
    paddingHorizontal: 24,
    paddingTop: 28,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
  },
  code: {
    height: 64,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    textAlign: 'center',
    fontFamily: fonts.extrabold,
    fontSize: 28,
    letterSpacing: 12,
    color: colors.text,
  },
});
