import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSession } from '@/auth/session';
import { API_URL, api } from './client';
import type {
  AdminBusiness,
  AdminSociety,
  BackupFile,
  BusinessStatus,
  BusinessType,
  ImportFlatsResult,
  PilotStats,
  Tower,
} from './types';

export const adminKeys = {
  businesses: (status: BusinessStatus) => ['admin-businesses', status] as const,
  societies: ['admin-societies'] as const,
  towers: (id: string) => ['admin-towers', id] as const,
  types: ['admin-types'] as const,
  stats: (days: number) => ['admin-stats', days] as const,
  backups: ['admin-backups'] as const,
  errors: ['admin-errors'] as const,
};

export const useAdminBusinesses = (status: BusinessStatus) =>
  useQuery({
    queryKey: adminKeys.businesses(status),
    queryFn: () => api.get<AdminBusiness[]>(`/api/admin/businesses?status=${status}`),
  });

export function useDecideBusiness() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision, note }: { id: string; decision: 'approve' | 'reject' | 'deactivate'; note: string | null }) =>
      api.post(`/api/admin/businesses/${id}/${decision}`, { note }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-businesses'] }),
  });
}

export const useAdminSocieties = () =>
  useQuery({ queryKey: adminKeys.societies, queryFn: () => api.get<AdminSociety[]>('/api/admin/societies') });

export function useSocietyActions() {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: adminKeys.societies });
    void client.invalidateQueries({ queryKey: ['societies'] });
  };
  return {
    create: useMutation({
      mutationFn: (s: { name: string; city: string }) => api.post<AdminSociety>('/api/admin/societies', s),
      onSuccess: refresh,
    }),
    setActive: useMutation({
      mutationFn: ({ id, active }: { id: string; active: boolean }) =>
        api.post(`/api/admin/societies/${id}/${active ? 'activate' : 'deactivate'}`),
      onSuccess: refresh,
    }),
  };
}

export const useAdminTowers = (societyId: string) =>
  useQuery({
    queryKey: adminKeys.towers(societyId),
    queryFn: () => api.get<Tower[]>(`/api/admin/societies/${societyId}/towers`),
  });

export function useTowerActions(societyId: string) {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: adminKeys.towers(societyId) });
    void client.invalidateQueries({ queryKey: adminKeys.societies });
  };
  return {
    importFlats: useMutation({
      mutationFn: (csv: string) => api.post<ImportFlatsResult>(`/api/admin/societies/${societyId}/flats/import`, { csv }),
      onSuccess: refresh,
    }),
    deleteTower: useMutation({
      mutationFn: (towerId: string) => api.delete(`/api/admin/societies/${societyId}/towers/${towerId}`),
      onSuccess: refresh,
    }),
  };
}

export const useAdminTypes = () =>
  useQuery({ queryKey: adminKeys.types, queryFn: () => api.get<BusinessType[]>('/api/admin/business-types') });

export function useTypeActions() {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: adminKeys.types });
    void client.invalidateQueries({ queryKey: ['business-types'] });
  };
  return {
    saveType: useMutation({
      mutationFn: (t: BusinessType) =>
        api.put(`/api/admin/business-types/${t.id}`, {
          name: t.name,
          orderingEnabled: t.orderingEnabled,
          sortOrder: t.sortOrder,
          isActive: t.isActive,
        }),
      onSuccess: refresh,
    }),
    addCategory: useMutation({
      mutationFn: ({ typeId, name, sortOrder }: { typeId: string; name: string; sortOrder: number }) =>
        api.post(`/api/admin/business-types/${typeId}/categories`, { name, sortOrder, isActive: true }),
      onSuccess: refresh,
    }),
    saveCategory: useMutation({
      mutationFn: ({ id, name, sortOrder, isActive }: { id: string; name: string; sortOrder: number; isActive: boolean }) =>
        api.put(`/api/admin/business-types/categories/${id}`, { name, sortOrder, isActive }),
      onSuccess: refresh,
    }),
  };
}

export const usePilotStats = (days: number) =>
  useQuery({ queryKey: adminKeys.stats(days), queryFn: () => api.get<PilotStats>(`/api/admin/stats?days=${days}`) });

export const useBackups = () =>
  useQuery({ queryKey: adminKeys.backups, queryFn: () => api.get<BackupFile[]>('/api/admin/backups') });

export function useBackupActions() {
  const client = useQueryClient();
  return {
    create: useMutation({
      mutationFn: () => api.post('/api/admin/backups'),
      onSuccess: () => client.invalidateQueries({ queryKey: adminKeys.backups }),
    }),
    /** Downloads a backup to the phone and opens the share sheet, to save it to Drive or send it. */
    share: useMutation({
      mutationFn: async (name: string) => {
        const token = useSession.getState().accessToken;
        const target = new File(Paths.cache, name);
        if (target.exists) {
          target.delete();
        }
        const file = await File.downloadFileAsync(`${API_URL}/api/admin/backups/${encodeURIComponent(name)}`, target, {
          headers: { Authorization: `Bearer ${token ?? ''}`, 'X-KBK-Client': 'app' },
        });
        await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', dialogTitle: name });
      },
    }),
  };
}

export const useErrorLog = () =>
  useQuery({
    queryKey: adminKeys.errors,
    queryFn: async () => (await api.get<{ lines: string[] }>('/api/admin/logs/errors')).lines,
  });
