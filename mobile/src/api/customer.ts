import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isOpen } from '@/lib/orders';
import { api } from './client';
import type { BusinessPage, Directory, Order, OrderSummary, PlaceOrderRequest } from './types';

export const keys = {
  directory: ['directory'] as const,
  kitchen: (id: string) => ['kitchen', id] as const,
  orders: ['orders'] as const,
  order: (id: string) => ['order', id] as const,
};

export const useDirectory = () =>
  useQuery({ queryKey: keys.directory, queryFn: () => api.get<Directory>('/api/directory/businesses') });

export const useKitchen = (id: string) =>
  useQuery({
    queryKey: keys.kitchen(id),
    queryFn: () => api.get<BusinessPage>(`/api/directory/businesses/${id}`),
    enabled: !!id,
  });

/** Open orders refresh every 30 seconds; live updates make it sooner. */
export const useMyOrders = () =>
  useQuery({
    queryKey: keys.orders,
    queryFn: () => api.get<OrderSummary[]>('/api/orders'),
    refetchInterval: (q) => (q.state.data?.some((o) => isOpen(o.status)) ? 30_000 : false),
  });

export const useOrder = (id: string) =>
  useQuery({
    queryKey: keys.order(id),
    queryFn: () => api.get<Order>(`/api/orders/${id}`),
    refetchInterval: (q) => {
      const o = q.state.data;
      return o && (isOpen(o.status) || o.payment.status === 'CustomerMarkedPaid') ? 30_000 : false;
    },
  });

export function usePlaceOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: PlaceOrderRequest) => api.post<Order>('/api/orders', request),
    onSuccess: (order) => {
      client.setQueryData(keys.order(order.id), order);
      void client.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

export function useOrderAction(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: { kind: 'cancel' } | { kind: 'paid'; utr: string | null }) =>
      action.kind === 'cancel'
        ? api.post<Order>(`/api/orders/${id}/cancel`)
        : api.post<Order>(`/api/orders/${id}/paid`, { utr: action.utr }),
    onSuccess: (order) => {
      client.setQueryData(keys.order(id), order);
      void client.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

export function useRequestDelivery(kitchenId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>(`/api/directory/businesses/${kitchenId}/delivery-request`),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.kitchen(kitchenId) });
      void client.invalidateQueries({ queryKey: keys.directory });
    },
  });
}
