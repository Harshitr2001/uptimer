'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CheckboxField, TextField } from '@/components/ui/Field';
import { ErrorState, LoadingRows, PageHeader, Panel } from '@/components/ui/Panel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useUser } from '@/features/auth/session';
import { MONITORS, type Monitor } from '@/graphql/monitors';
import { SAVE_STATUS_PAGE, STATUS_PAGE, type StatusPage } from '@/graphql/statusPage';
import { errorMessage } from '@/lib/errors';
import { formatTarget } from '@/lib/format';
import { useForm } from '@/lib/useForm';
import { withToast } from '@/lib/withToast';
import { statusPageSchema, toSlug } from './schema';

function PublicLink({ page }: { page: StatusPage }) {
  const url = `${window.location.origin}/s/${page.slug}`;
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => toast.success('The link was copied.'),
      () => toast.error('The browser did not allow copying. Select the link and copy it.')
    );

  return (
    <Panel className="mb-4 max-w-3xl">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <StatusBadge state={page.enabled ? 'up' : 'paused'} label={page.enabled ? 'Public' : 'Off'} />
        <p className="min-w-0 flex-1 basis-56 break-all">{url}</p>
        <div className="flex gap-2">
          <Button icon={Copy} onClick={() => void copy()}>
            Copy link
          </Button>
          {page.enabled && (
            <ButtonLink href={`/s/${page.slug}`} target="_blank" icon={ExternalLink}>
              Open
            </ButtonLink>
          )}
        </div>
      </div>
    </Panel>
  );
}

function SettingsForm({ page, monitors }: { page: StatusPage | null; monitors: Monitor[] }) {
  const user = useUser();
  const [savePage] = useMutation(SAVE_STATUS_PAGE, {
    update: (cache, { data }) => {
      if (data) cache.writeQuery({ query: STATUS_PAGE, data: { getStatusPage: data.saveStatusPage } });
    }
  });
  const form = useForm(statusPageSchema, {
    title: page?.title ?? `${user.username} status`,
    slug: page?.slug ?? toSlug(`${user.username}-status`),
    enabled: page?.enabled ?? true,
    // Deleted monitors may still be in the saved list.
    monitorIds: page?.monitorIds.filter((id) => monitors.some((monitor) => monitor.id === id)) ?? []
  });
  const { values, errors, setValue } = form;

  const submit = form.handleSubmit(async (variables) => {
    await withToast(() => savePage({ variables: { page: variables } }), 'The status page was saved.');
  });

  const choose = (id: number, chosen: boolean) =>
    setValue('monitorIds', chosen ? [...values.monitorIds, id] : values.monitorIds.filter((other) => other !== id));

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-4">
      <Panel title="Page">
        <div className="space-y-5 p-4">
          <CheckboxField
            label="Status page is on"
            hint="Anyone with the link can open it, without logging in."
            checked={values.enabled}
            onChange={(event) => setValue('enabled', event.target.checked)}
          />
          <TextField
            label="Title"
            name="title"
            value={values.title}
            error={errors.title}
            onChange={(event) => setValue('title', event.target.value)}
          />
          <TextField
            label="Address"
            name="slug"
            autoCapitalize="none"
            spellCheck={false}
            hint={`The page opens at /s/${values.slug || '…'}`}
            value={values.slug}
            error={errors.slug}
            onChange={(event) => setValue('slug', event.target.value.toLowerCase())}
          />
        </div>
      </Panel>
      <Panel title="Monitors on the page">
        {monitors.length === 0 ? (
          <p className="px-4 py-6 text-muted">You have no monitors yet. Create one, then choose it here.</p>
        ) : (
          <fieldset>
            <legend className="px-4 pt-3 text-muted">The page shows their names, not their addresses.</legend>
            <ul className="divide-y divide-line">
              {monitors.map((monitor) => (
                <li key={monitor.id}>
                  <CheckboxField
                    className="px-4 py-3"
                    label={monitor.name}
                    hint={formatTarget(monitor)}
                    checked={values.monitorIds.includes(monitor.id)}
                    onChange={(event) => choose(monitor.id, event.target.checked)}
                  />
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </Panel>
      <div className="flex justify-end pt-2">
        <Button type="submit" variant="primary" loading={form.submitting}>
          Save
        </Button>
      </div>
    </form>
  );
}

export function StatusPageSettings() {
  const user = useUser();
  const page = useQuery(STATUS_PAGE, { fetchPolicy: 'network-only' });
  const monitors = useQuery(MONITORS, { variables: { userId: String(user.id) } });
  const error = page.error ?? monitors.error;
  const list = monitors.data && (monitors.data.getUserMonitors?.monitors ?? []);

  const retry = () => {
    void page.refetch().catch(() => undefined);
    void monitors.refetch().catch(() => undefined);
  };

  const content = () => {
    if (!page.data || !list) return error ? <ErrorState message={errorMessage(error)} onRetry={retry} /> : <LoadingRows />;
    const saved = page.data.getStatusPage;
    return (
      <>
        {saved && <PublicLink page={saved} />}
        <SettingsForm page={saved} monitors={list} />
      </>
    );
  };

  return (
    <>
      <PageHeader title="Status page" description="A public page that shows whether your services work." />
      {content()}
    </>
  );
}
