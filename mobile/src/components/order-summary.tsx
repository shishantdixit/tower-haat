import { View } from 'react-native';
import type { Order } from '@/api/types';
import { istDayDateTime, istTime, rupees } from '@/lib/format';
import { statusLabel } from '@/lib/orders';
import { Card, CardTitle, Divider, Icon, Row, Text, VegMark, colors, type IconName } from '@/ui';

/** Items, bill and delivery details of an order, for the customer and the owner. */
export function OrderSummary({ order: o, view = 'customer' }: { order: Order; view?: 'customer' | 'owner' }) {
  return (
    <>
      <Card style={{ gap: 4 }}>
        <CardTitle icon="file-text">Order summary</CardTitle>
        {o.items.map((line, i) => (
          <Row key={i} gap={10} style={{ paddingVertical: 4 }}>
            <VegMark isVeg={line.isVeg} />
            <View style={{ flex: 1 }}>
              <Text>
                <Text weight="bold">{line.quantity} ×</Text> {line.name}
              </Text>
              <Text variant="tiny" muted>
                {rupees(line.price)} each
              </Text>
            </View>
            <Text weight="bold">{rupees(line.lineTotal)}</Text>
          </Row>
        ))}
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Item total</Text>
          <Text>{rupees(o.subtotal)}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Delivery fee</Text>
          <Text>{o.deliveryCharge > 0 ? rupees(o.deliveryCharge) : 'Free'}</Text>
        </Row>
        <Divider dashed />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text weight="extrabold">Total</Text>
          <Text weight="extrabold">{rupees(o.total)}</Text>
        </Row>
      </Card>

      <Card style={{ gap: 12 }}>
        <Detail
          icon="map-pin"
          label="Deliver to"
          value={`${view === 'owner' ? `${o.customerName}, ` : ''}Tower ${o.tower}, Flat ${o.flat}, ${o.societyName}`}
        />
        <Detail icon="clock" label="When" value={o.preferredTime ? istDayDateTime(o.preferredTime) : 'As soon as possible'} />
        <Detail icon="calendar" label="Placed" value={istDayDateTime(o.placedAt)} />
        {o.note ? <Detail icon="edit-3" label="Note" value={`“${o.note}”`} /> : null}
      </Card>

      {view === 'owner' ? (
        <Card style={{ gap: 8 }}>
          <CardTitle icon="clock">Timeline</CardTitle>
          {o.history.map((step, i) => (
            <View key={i}>
              <Text>
                <Text weight="bold">{statusLabel(step.status, 'owner')}</Text>
                <Text muted> · {istTime(step.at)}</Text>
              </Text>
              {step.reason ? (
                <Text variant="small" color={colors.danger}>
                  {step.reason}
                </Text>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}
    </>
  );
}

function Detail({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Row gap={12} style={{ alignItems: 'flex-start' }}>
      <View style={{ marginTop: 2 }}>
        <Icon name={icon} size={18} color={colors.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="tiny" muted>
          {label}
        </Text>
        <Text weight="semibold">{value}</Text>
      </View>
    </Row>
  );
}
