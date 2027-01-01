'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import { useRouter } from 'next/navigation';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/Panel';
import { useUser } from '@/features/auth/session';
import { useContactGroups } from '@/features/contacts/useContactGroups';
import type { BaseOutput } from '@/features/monitor-form/fields';
import { MonitorForm } from '@/features/monitor-form/MonitorForm';
import { CREATE_SSL_MONITOR, SSL_MONITOR, UPDATE_SSL_MONITOR } from '@/graphql/ssl';
import { errorMessage } from '@/lib/errors';
import { withToast } from '@/lib/withToast';
import { SSL_CONFIG, toSslFormValues } from './config';

export function CreateSslMonitor() {
  const user = useUser();
  const router = useRouter();
  const contacts = useContactGroups();
  const [createMonitor] = useMutation(CREATE_SSL_MONITOR);

  const save = async (output: BaseOutput) => {
    const monitor = { ...output, userId: user.id, status: 0 };
    if (await withToast(() => createMonitor({ variables: { monitor } }), `${output.name} was created.`)) router.push('/ssl');
  };

  return (
    <>
      <PageHeader title="New SSL monitor" />
      {contacts.error && <ErrorState message={errorMessage(contacts.error)} onRetry={contacts.refetch} />}
      {!contacts.options && !contacts.error && <LoadingRows />}
      {contacts.options && (
        <MonitorForm config={SSL_CONFIG} contactGroups={contacts.options} cancelHref="/ssl" onSave={save} />
      )}
    </>
  );
}

export function EditSslMonitor({ monitorId }: { monitorId: string }) {
  const user = useUser();
  const router = useRouter();
  const contacts = useContactGroups();
  const { data, error: loadError, refetch } = useQuery(SSL_MONITOR, { variables: { monitorId }, fetchPolicy: 'no-cache' });
  const [updateMonitor] = useMutation(UPDATE_SSL_MONITOR);

  const monitor = data?.getSingleSSLMonitor?.sslMonitors?.[0];
  const error = loadError ?? contacts.error;

  const save = async (output: BaseOutput) => {
    if (!monitor) return;
    const input = { ...output, userId: user.id, status: monitor.status ?? 0 };
    const variables = { monitorId: monitor.id, userId: user.id, monitor: input };
    if (await withToast(() => updateMonitor({ variables }), `${output.name} was saved.`)) router.push('/ssl');
  };

  return (
    <>
      <PageHeader title="Edit SSL monitor" description={monitor?.name} />
      {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} />}
      {!error && (!monitor || !contacts.options) && <LoadingRows />}
      {!error && monitor && contacts.options && (
        <MonitorForm
          config={SSL_CONFIG}
          saved={toSslFormValues(monitor)}
          contactGroups={contacts.options}
          cancelHref="/ssl"
          onSave={save}
        />
      )}
    </>
  );
}
