import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useSession } from '@/auth/session';
import { isOpen } from '@/lib/orders';
import { api } from './client';
import type {
  BusinessSettings,
  BusinessType,
  DeliveryRequestSummary,
  EnterOrderRequest,
  Order,
  OwnerBusiness,
  OwnerItem,
  OwnerOrderTab,
  OwnerOrders,
  PaymentAction,
  Photo,
  PrepSummary,
  SaveBusinessRequest,
  SaveItemRequest,
  Society,
} from './types';

const base = '/api/my/business';

export const ownerKeys = {
  kitchen: (userId?: string) => ['my-kitchen', userId] as const,
  items: ['my-items'] as const,
  orders: (tab: OwnerOrderTab) => ['my-orders', tab] as const,
  order: (id: string) => ['my-order', id] as const,
  prep: ['my-prep'] as const,
  requests: ['my-delivery-requests'] as const,
};

/** Keeps the kitchen everywhere it is shown in step with what the server returned. */
function useSetKitchen() {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id);
  return (kitchen: OwnerBusiness) => client.setQueryData(ownerKeys.kitchen(userId), kitchen);
}

export const useBusinessTypes = () =>
  useQuery({ queryKey: ['business-types'], queryFn: () => api.get<BusinessType[]>('/api/business-types') });

export const useSocieties = () =>
  useQuery({ queryKey: ['societies'], queryFn: () => api.get<Society[]>('/api/societies', { auth: false }) });

export function useSaveKitchen(mode: 'register' | 'edit') {
  const set = useSetKitchen();
  return useMutation({
    mutationFn: (request: SaveBusinessRequest) =>
      mode === 'register' ? api.post<OwnerBusiness>(base, request) : api.put<OwnerBusiness>(base, request),
    onSuccess: set,
  });
}

export function useKitchenSettings() {
  const set = useSetKitchen();
  return useMutation({
    mutationFn: (request: Omit<BusinessSettings, 'isOpen'>) => api.put<OwnerBusiness>(`${base}/settings`, request),
    onSuccess: set,
  });
}

export function useSetOpen() {
  const set = useSetKitchen();
  return useMutation({
    mutationFn: (isOpen: boolean) => api.post<OwnerBusiness>(`${base}/open`, { isOpen }),
    onSuccess: set,
  });
}

export function useDeliveryArea() {
  const set = useSetKitchen();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change:
      | { kind: 'set'; societyId: string; deliveryCharge: number | null; minOrderValue: number | null }
      | { kind: 'remove'; societyId: string }) =>
      change.kind === 'set'
        ? api.put<OwnerBusiness>(`${base}/delivery-areas/${change.societyId}`, {
            deliveryCharge: change.deliveryCharge,
            minOrderValue: change.minOrderValue,
          })
        : api.delete<OwnerBusiness>(`${base}/delivery-areas/${change.societyId}`),
    onSuccess: (kitchen) => {
      set(kitchen);
      void client.invalidateQueries({ queryKey: ownerKeys.requests });
    },
  });
}

export const useDeliveryRequests = (enabled = true) =>
  useQuery({
    queryKey: ownerKeys.requests,
    queryFn: () => api.get<DeliveryRequestSummary[]>(`${base}/delivery-requests`),
    enabled,
  });

/** Picks a photo, shrinks it to 1600 px on the longest side as JPEG, and uploads it. */
export async function pickAndUpload<T>(path: string, source: 'library' | 'camera'): Promise<T | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: true, aspect: [4, 3] };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Allow camera access in your phone settings to take a photo.');
    }
  }
  const picked = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (picked.canceled || !picked.assets[0]) {
    return null;
  }
  const asset = picked.assets[0];
  const longest = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (longest > 1600) {
    context.resize(asset.width >= asset.height ? { width: 1600, height: null } : { width: null, height: 1600 });
  }
  const rendered = await context.renderAsync();
  const image = await rendered.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return api.upload<T>(path, { uri: image.uri, mimeType: 'image/jpeg' });
}

export function useKitchenPhotos() {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id);
  const refresh = () => client.invalidateQueries({ queryKey: ownerKeys.kitchen(userId) });
  return {
    add: useMutation({ mutationFn: (source: 'library' | 'camera') => pickAndUpload<Photo>(`${base}/photos`, source), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: string) => api.delete(`${base}/photos/${id}`), onSuccess: refresh }),
  };
}

export const useItems = (enabled = true) =>
  useQuery({ queryKey: ownerKeys.items, queryFn: () => api.get<OwnerItem[]>(`${base}/items`), enabled });

export function useItemActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ownerKeys.items });
  return {
    save: useMutation({
      mutationFn: ({ id, request }: { id?: string; request: SaveItemRequest }) =>
        id ? api.put<OwnerItem>(`${base}/items/${id}`, request) : api.post<OwnerItem>(`${base}/items`, request),
      onSuccess: refresh,
    }),
    setAvailable: useMutation({
      mutationFn: ({ id, available }: { id: string; available: boolean }) =>
        api.post<OwnerItem>(`${base}/items/${id}/availability`, { isAvailableToday: available }),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.delete(`${base}/items/${id}`), onSuccess: refresh }),
    photo: useMutation({
      mutationFn: ({ id, source }: { id: string; source: 'library' | 'camera' }) =>
        pickAndUpload<OwnerItem>(`${base}/items/${id}/photo`, source),
      onSuccess: refresh,
    }),
    removePhoto: useMutation({ mutationFn: (id: string) => api.delete(`${base}/items/${id}/photo`), onSuccess: refresh }),
  };
}

/** New orders refresh every 20 seconds as a fallback to live updates. */
export const useOwnerOrders = (tab: OwnerOrderTab, enabled = true) =>
  useQuery({
    queryKey: ownerKeys.orders(tab),
    queryFn: () => api.get<OwnerOrders>(`${base}/orders?tab=${tab}`),
    refetchInterval: 20_000,
    enabled,
  });

export const useOwnerOrder = (id: string) =>
  useQuery({
    queryKey: ownerKeys.order(id),
    queryFn: () => api.get<Order>(`${base}/orders/${id}`),
    refetchInterval: (q) => (q.state.data && isOpen(q.state.data.status) ? 20_000 : false),
  });

export function useOwnerOrderAction(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action:
      | { kind: 'accept' | 'advance' }
      | { kind: 'reject' | 'cancel'; reason: string }
      | { kind: 'payment'; action: PaymentAction; note?: string | null }) => {
      switch (action.kind) {
        case 'accept':
        case 'advance':
          return api.post<Order>(`${base}/orders/${id}/${action.kind}`);
        case 'reject':
        case 'cancel':
          return api.post<Order>(`${base}/orders/${id}/${action.kind}`, { reason: action.reason });
        case 'payment':
          return api.post<Order>(`${base}/orders/${id}/payment`, { action: action.action, note: action.note ?? null });
      }
    },
    onSuccess: (order) => {
      client.setQueryData(ownerKeys.order(id), order);
      void client.invalidateQueries({ queryKey: ['my-orders'] });
      void client.invalidateQueries({ queryKey: ownerKeys.prep });
    },
  });
}

export function useEnterOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: EnterOrderRequest) => api.post<Order>(`${base}/orders`, request),
    onSuccess: (order) => {
      client.setQueryData(ownerKeys.order(order.id), order);
      void client.invalidateQueries({ queryKey: ['my-orders'] });
      void client.invalidateQueries({ queryKey: ownerKeys.prep });
    },
  });
}

export const usePrep = () => useQuery({ queryKey: ownerKeys.prep, queryFn: () => api.get<PrepSummary>(`${base}/prep-summary`) });
