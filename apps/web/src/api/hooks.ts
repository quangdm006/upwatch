import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';
import type {
  Incident,
  LatencyPoint,
  LatencyRange,
  Monitor,
  MonitorChanges,
  MonitorInput,
  StatusPage,
  User,
} from './types';

/**
 * Server state. Queries refresh every 10 s (see queryClient in main.tsx); polling pauses
 * while the browser tab is hidden.
 */
export const keys = {
  me: ['me'] as const,
  monitors: ['monitors'] as const,
  monitor: (id: string) => ['monitors', id] as const,
  latency: (id: string, range: LatencyRange) =>
    ['monitors', id, 'latency', range] as const,
  incidents: (id: string) => ['monitors', id, 'incidents'] as const,
  statusPage: (slug: string) => ['status', slug] as const,
};

export const useMe = () =>
  useQuery({ queryKey: keys.me, queryFn: () => apiFetch<User>('/me') });

export const useMonitors = () =>
  useQuery({
    queryKey: keys.monitors,
    queryFn: () => apiFetch<Monitor[]>('/monitors'),
  });

export const useMonitor = (id: string) =>
  useQuery({
    queryKey: keys.monitor(id),
    queryFn: () => apiFetch<Monitor>(`/monitors/${id}`),
  });

export const useLatency = (id: string, range: LatencyRange) =>
  useQuery({
    queryKey: keys.latency(id, range),
    queryFn: () =>
      apiFetch<LatencyPoint[]>(`/monitors/${id}/latency?range=${range}`),
  });

export const useIncidents = (id: string) =>
  useQuery({
    queryKey: keys.incidents(id),
    queryFn: () => apiFetch<Incident[]>(`/monitors/${id}/incidents`),
  });

export const useStatusPage = (slug: string) =>
  useQuery({
    queryKey: keys.statusPage(slug),
    queryFn: () =>
      apiFetch<StatusPage>(`/status/${encodeURIComponent(slug)}`, {
        auth: false,
      }),
    retry: false,
  });

export function useCreateMonitor() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: MonitorInput) =>
      apiFetch<Monitor>('/monitors', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.monitors }),
  });
}

export function useUpdateMonitor(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: MonitorChanges) =>
      apiFetch<Monitor>(`/monitors/${id}`, { method: 'PATCH', body: changes }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.monitors }),
  });
}

export function useDeleteMonitor() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/monitors/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.monitors }),
  });
}

export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: { telegramChatId: string | null }) =>
      apiFetch<User>('/me', { method: 'PATCH', body: changes }),
    onSuccess: (user) => client.setQueryData(keys.me, user),
  });
}
