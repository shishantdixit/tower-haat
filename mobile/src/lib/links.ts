import { API_URL } from '@/api/client';

/** The kitchen's shareable link: opens the app when installed, else a page with the menu. */
export const kitchenLink = (kitchenId: string) => `${API_URL}/k/${kitchenId}`;
