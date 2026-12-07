import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/auth/session';
import { api } from './client';
import type { OwnerBusiness } from './types';

/** The signed-in resident's own kitchen, or null; shared by the tab bar and the kitchen screens. */
export function useMyKitchen() {
  const userId = useSession((s) => s.user?.id);
  const resident = useSession((s) => !!s.user?.profile);
  return useQuery({
    queryKey: ['my-kitchen', userId] as const,
    queryFn: () => api.get<OwnerBusiness | null>('/api/my/business'),
    enabled: resident,
  });
}
