import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { API_URL } from '@/api/client';
import { freshAccessToken, useSession } from '@/auth/session';

/** Mirrors the API's OrderChangedEvent. */
export interface OrderChanged {
  orderId: string;
  businessId: string;
  status: string;
  paymentStatus: string;
  isNewOrder: boolean;
}

/** The latest new order for a kitchen owner, shown as a banner until tapped or timed out. */
export const useNewOrderBanner = create<{ orderId: string | null; show: (id: string | null) => void }>((set) => ({
  orderId: null,
  show: (orderId) => set({ orderId }),
}));

/** Opens the screen a notification points at; only app paths are followed. */
export function openNotificationUrl(url: unknown): void {
  if (typeof url === 'string' && url.startsWith('/')) {
    router.push(url as Href);
  }
}

/**
 * While signed in: listens on the orders hub and refreshes affected screens the moment an order
 * changes, follows notification taps (also the one that opened the app), and refreshes on any
 * notification that arrives while the app is open. Polling stays as the fallback.
 */
export function useRealtime(): void {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id);
  const connection = useRef<HubConnection | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }
    const refresh = (e?: OrderChanged) => {
      void client.invalidateQueries({ queryKey: ['orders'] });
      void client.invalidateQueries({ queryKey: ['my-orders'] });
      void client.invalidateQueries({ queryKey: ['my-prep'] });
      if (e) {
        void client.invalidateQueries({ queryKey: ['order', e.orderId] });
        void client.invalidateQueries({ queryKey: ['my-order', e.orderId] });
      }
    };

    const hub = new HubConnectionBuilder()
      .withUrl(`${API_URL}/hubs/orders`, { accessTokenFactory: async () => (await freshAccessToken()) ?? '' })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();
    hub.on('orderChanged', (e: OrderChanged) => {
      refresh(e);
      if (e.isNewOrder) {
        useNewOrderBanner.getState().show(e.orderId);
      }
    });
    connection.current = hub;
    void hub.start().catch(() => undefined);

    // Reconnect when the app comes back to the foreground; phones drop sockets in the background.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        if (hub.state === 'Disconnected') {
          void hub.start().catch(() => undefined);
        }
      }
    });

    const received = Notifications.addNotificationReceivedListener(() => refresh());
    const tapped = Notifications.addNotificationResponseReceivedListener((response) =>
      openNotificationUrl(response.notification.request.content.data?.url),
    );
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => response && openNotificationUrl(response.notification.request.content.data?.url))
      .catch(() => undefined);

    return () => {
      appState.remove();
      received.remove();
      tapped.remove();
      void hub.stop();
      connection.current = null;
    };
  }, [client, userId]);
}
