'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import clsx from 'clsx';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/Panel';
import { useUser } from '@/features/auth/session';
import { useContactGroups } from '@/features/contacts/useContactGroups';
import { MonitorForm } from '@/features/monitor-form/MonitorForm';
import { CREATE_MONITOR, MONITOR_SETTINGS, UPDATE_MONITOR, type MonitorType } from '@/graphql/monitors';
import { errorMessage } from '@/lib/errors';
import { withToast } from '@/lib/withToast';
import { MONITOR_CONFIGS, MONITOR_TYPES, toFormValues, type MonitorOutput } from './config';
import { monitorPath } from './monitor';

export function CreateMonitor({ type }: { type: MonitorType }) {
  const user = useUser();
  const router = useRouter();
  const contacts = useContactGroups();
  const [createMonitor] = useMutation(CREATE_MONITOR);

  const save = async (output: MonitorOutput) => {
    const monitor = { ...output, type, userId: user.id, status: 0 as const };
    if (await withToast(() => createMonitor({ variables: { monitor } }), `${output.name} was created.`)) {
      router.push('/status');
    }
  };

  return (
    <>
      <PageHeader title="New monitor" />
      <nav aria-label="Monitor type" className="mb-4 grid max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4">
        {MONITOR_TYPES.map((option) => {
          const { icon: Icon, label } = MONITOR_CONFIGS[option];
          return (
            <Link
              key={option}
              href={`/uptime/${option}/create`}
              replace
              aria-current={option === type ? 'page' : undefined}
              className={clsx(
                'flex h-11 items-center gap-2.5 rounded-lg border bg-surface px-3.5 font-medium transition-colors',
                option === type ? 'border-accent text-accent' : 'border-line text-muted hover:text-ink'
              )}
            >
              <Icon size={18} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      {contacts.error && <ErrorState message={errorMessage(contacts.error)} onRetry={contacts.refetch} />}
      {!contacts.options && !contacts.error && <LoadingRows />}
      {contacts.options && (
        <MonitorForm
          key={type}
          config={MONITOR_CONFIGS[type]}
          contactGroups={contacts.options}
          cancelHref="/status"
          onSave={save}
        />
      )}
    </>
  );
}

export function EditMonitor({ type, monitorId }: { type: MonitorType; monitorId: string }) {
  const user = useUser();
  const router = useRouter();
  const contacts = useContactGroups();
  const settings = useQuery(MONITOR_SETTINGS, { variables: { monitorId }, fetchPolicy: 'no-cache' });
  const [updateMonitor] = useMutation(UPDATE_MONITOR);

  const monitor = settings.data?.getSingleMonitor?.monitors[0];
  const error = settings.error ?? contacts.error;

  const save = async (output: MonitorOutput) => {
    if (!monitor) return;
    const input = { ...output, type: monitor.type, userId: user.id, status: monitor.status };
    const variables = { monitorId, userId: String(user.id), monitor: input };
    if (await withToast(() => updateMonitor({ variables }), `${output.name} was saved.`)) {
      router.push(monitorPath({ id: monitor.id, type: monitor.type }));
    }
  };

  return (
    <>
      <PageHeader title="Edit monitor" description={monitor?.name} />
      {error && <ErrorState message={errorMessage(error)} onRetry={() => void settings.refetch().catch(() => undefined)} />}
      {!error && (!monitor || !contacts.options) && <LoadingRows />}
      {!error && monitor && contacts.options && (
        <MonitorForm
          config={MONITOR_CONFIGS[monitor.type] ?? MONITOR_CONFIGS[type]}
          saved={toFormValues(monitor)}
          contactGroups={contacts.options}
          cancelHref={monitorPath(monitor)}
          onSave={save}
        />
      )}
    </>
  );
}
