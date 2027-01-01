import { useSubscription } from '@apollo/client/react';
import { useUser } from '@/features/auth/session';
import { MONITORS, MONITORS_UPDATED } from '@/graphql/monitors';
import { usePreference } from '@/lib/preferences';

/** While auto refresh is on, the server sends the whole list after every new check. */
export function useLiveMonitors() {
  const user = useUser();
  const [autoRefresh, setAutoRefresh] = usePreference('auto-refresh', ['off', 'on'] as const);
  const on = autoRefresh === 'on';

  const { error } = useSubscription(MONITORS_UPDATED, {
    skip: !on,
    ignoreResults: true,
    onData: ({ client, data }) => {
      const update = data.data?.monitorsUpdated;
      if (!update) return;
      client.writeQuery({
        query: MONITORS,
        variables: { userId: String(user.id) },
        data: { getUserMonitors: { __typename: 'MonitorResponse', monitors: update.monitors } }
      });
    }
  });

  return { on, setOn: (next: boolean) => setAutoRefresh(next ? 'on' : 'off'), failed: on && Boolean(error) };
}
