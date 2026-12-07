import { StyleSheet, View } from 'react-native';
import type { Order } from '@/api/types';
import { istTime } from '@/lib/format';
import { trackSteps } from '@/lib/orders';
import { Icon, Text, colors } from '@/ui';

/** The happy path of an order as steps, each with the time it was reached (C-07). */
export function OrderTracker({ order }: { order: Order }) {
  const steps = trackSteps(order);
  return (
    <View style={styles.row}>
      {steps.map((step, i) => {
        const done = !!step.at;
        const lineDone = done && i > 0 && !!steps[i - 1].at;
        return (
          <View key={step.status} style={styles.step}>
            {i > 0 ? <View style={[styles.line, lineDone && { backgroundColor: colors.green }]} /> : null}
            <View
              style={[
                styles.node,
                done && { borderColor: colors.green, backgroundColor: step.current ? colors.surface : colors.green },
                step.current && styles.current,
              ]}
            >
              {done && !step.current ? <Icon name="check" size={13} color="#fff" /> : null}
            </View>
            <Text variant="tiny" center color={done ? colors.text : colors.faint} style={{ marginTop: 6 }}>
              {step.label}
            </Text>
            <Text variant="tiny" center muted style={{ fontSize: 10 }}>
              {step.at ? istTime(step.at) : ' '}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 18 },
  step: { flex: 1, alignItems: 'center' },
  line: { position: 'absolute', top: 11, right: '50%', width: '100%', height: 3, backgroundColor: colors.border },
  node: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  current: { borderColor: colors.green, shadowColor: colors.green, shadowOpacity: 0.4, shadowRadius: 6, elevation: 3 },
});
