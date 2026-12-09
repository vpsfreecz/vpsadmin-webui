import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../app/auth';
import { fetchUserClusterResources } from '../../../lib/api/clusterResources';
import { resourceAvailable, type VpsResourceField } from './VpsResourceAvailability';

export function useVpsResourceAvailability(ownerId: number | undefined, environmentId: number | undefined) {
  const auth = useAuth();
  const isAdmin = auth.role === 'admin';
  const enabled = !isAdmin && ownerId !== undefined && environmentId !== undefined;
  const query = useQuery({
    queryKey: ['user_cluster_resources', { userId: ownerId, environmentId, limit: 100 }],
    queryFn: async () => (await fetchUserClusterResources(ownerId!, { environmentId, limit: 100 })).data,
    enabled,
  });
  return {
    available: (name: VpsResourceField) => resourceAvailable(name, enabled && query.isSuccess ? query.data : undefined, environmentId, isAdmin),
    ready: isAdmin || (enabled && query.isSuccess),
    loading: enabled && query.isPending,
    error: enabled && query.isError,
    canRetry: enabled,
    retry: () => { if (enabled) void query.refetch(); },
  };
}
