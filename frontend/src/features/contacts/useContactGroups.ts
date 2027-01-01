import { useQuery } from '@apollo/client/react';
import { useUser } from '@/features/auth/session';
import { CONTACT_GROUPS } from '@/graphql/contacts';

export function useContactGroups() {
  const user = useUser();
  const { data, error, refetch } = useQuery(CONTACT_GROUPS, {
    variables: { userId: String(user.id) },
    fetchPolicy: 'cache-and-network'
  });
  const groups = data && (data.getUserNotificationGroups.notifications ?? []);
  return {
    groups,
    options: groups?.map((group) => ({ value: group.id, label: group.groupName })),
    error: groups ? undefined : error,
    refetch: () => void refetch().catch(() => undefined)
  };
}
