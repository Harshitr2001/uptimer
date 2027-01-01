'use client';

import { useMutation } from '@apollo/client/react';
import { RowActions } from '@/components/RowActions';
import { useUser } from '@/features/auth/session';
import { DELETE_MONITOR, TOGGLE_MONITOR, type Monitor } from '@/graphql/monitors';

interface Props {
  monitor: Monitor;
  layout?: 'menu' | 'buttons';
  onDeleted?: () => void;
}

export function MonitorActions({ monitor, layout, onDeleted }: Props) {
  const user = useUser();
  const [toggle] = useMutation(TOGGLE_MONITOR);
  const [remove] = useMutation(DELETE_MONITOR, {
    update: (cache) => {
      cache.evict({ id: cache.identify({ __typename: 'MonitorResult', id: monitor.id }) });
      cache.gc();
    }
  });
  const { id, name, type, active } = monitor;

  return (
    <RowActions
      name={name}
      layout={layout}
      active={active}
      editHref={`/uptime/${type}/edit/${id}`}
      deleteWarning="This also deletes its check history. It cannot be undone."
      onToggle={() => toggle({ variables: { monitor: { monitorId: id, userId: user.id, name, active: !active } } })}
      onDelete={() => remove({ variables: { monitorId: String(id), userId: String(user.id), type } })}
      onDeleted={onDeleted}
    />
  );
}
