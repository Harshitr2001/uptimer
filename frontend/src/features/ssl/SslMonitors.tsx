'use client';

import { NetworkStatus } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { Info, Plus, SearchX, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { ListToolbar } from '@/components/ListToolbar';
import { RowActions } from '@/components/RowActions';
import { ButtonLink } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Panel } from '@/components/ui/Panel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useUser } from '@/features/auth/session';
import { searchMonitors } from '@/features/monitors/monitor';
import { DELETE_SSL_MONITOR, SSL_MONITORS, TOGGLE_SSL_MONITOR, type SslMonitor } from '@/graphql/ssl';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatInterval } from '@/lib/format';
import { usePagedSearch } from '@/lib/usePagedSearch';
import { withToast } from '@/lib/withToast';
import { CertificateDetails } from './CertificateDetails';
import { parseCertificate } from './certificate';

const NONE: SslMonitor[] = [];

const newMonitor = (
  <ButtonLink href="/ssl/create" variant="primary" icon={Plus}>
    New SSL monitor
  </ButtonLink>
);

function SslRow({ monitor, onDetails }: { monitor: SslMonitor; onDetails: () => void }) {
  const user = useUser();
  const [toggle] = useMutation(TOGGLE_SSL_MONITOR);
  const [remove] = useMutation(DELETE_SSL_MONITOR, {
    update: (cache) => {
      cache.evict({ id: cache.identify({ __typename: 'SSLMonitorResult', id: monitor.id }) });
      cache.gc();
    }
  });
  const { id, name } = monitor;
  const active = monitor.active ?? false;
  const certificate = parseCertificate(monitor);

  return (
    <li className="relative px-4 py-3 md:grid md:grid-cols-[minmax(0,1fr)_11.5rem_11rem_5rem_2.25rem] md:items-center md:gap-4">
      <div className="min-w-0 pr-10 md:pr-0">
        <button type="button" onClick={onDetails} className="block max-w-full truncate rounded font-medium hover:underline">
          {name}
        </button>
        <p className="truncate text-[0.8125rem] text-muted">{monitor.url.replace('https://', '')}</p>
      </div>
      <div className="mt-2 md:mt-0">
        <StatusBadge state={certificate.state} label={certificate.summary} />
      </div>
      <p className="mt-2 min-w-0 text-[0.8125rem] text-muted md:mt-0">
        {certificate.validTo && <span className="block text-sm text-ink">Until {formatDate(certificate.validTo)}</span>}
        <span className="block truncate">{certificate.reason ?? certificate.issuerOrganization ?? certificate.issuerName}</span>
      </p>
      <p className="text-[0.8125rem] text-muted md:text-right md:text-sm">
        <span className="md:sr-only">Checked every </span>
        {formatInterval(monitor.frequency)}
      </p>
      <div className="absolute top-3 right-3 md:static">
        <RowActions
          name={name}
          active={active}
          editHref={`/ssl/edit/${id}`}
          deleteWarning="Its certificate is no longer checked. This cannot be undone."
          extraItems={[{ label: 'Details', icon: Info, onSelect: onDetails }]}
          onToggle={() => toggle({ variables: { monitor: { monitorId: id, userId: user.id, name, active: !active } } })}
          onDelete={() => remove({ variables: { monitorId: id, userId: user.id } })}
        />
      </div>
    </li>
  );
}

export function SslMonitors() {
  const user = useUser();
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const { data, error, networkStatus, refetch } = useQuery(SSL_MONITORS, {
    variables: { userId: String(user.id) },
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true
  });
  const monitors = data && (data.getUserSSLMonitors?.sslMonitors ?? NONE);
  const { query, setQuery, visible, pagination } = usePagedSearch(monitors ?? NONE, searchMonitors);
  const details = monitors?.find((monitor) => monitor.id === detailsId);

  const content = () => {
    if (!monitors) {
      return error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} /> : <LoadingRows />;
    }
    if (monitors.length === 0) {
      return (
        <EmptyState icon={ShieldCheck} title="No SSL monitors yet" action={newMonitor}>
          Add a site, and you hear about it before its certificate expires.
        </EmptyState>
      );
    }
    if (visible.length === 0) return <EmptyState icon={SearchX} title={`Nothing matches “${query}”`} />;
    return (
      <ul className="divide-y divide-line">
        {visible.map((monitor) => (
          <SslRow key={monitor.id} monitor={monitor} onDetails={() => setDetailsId(monitor.id)} />
        ))}
      </ul>
    );
  };

  return (
    <>
      <PageHeader title="SSL certificates">{newMonitor}</PageHeader>
      {monitors && monitors.length > 0 && (
        <ListToolbar
          query={query}
          onQuery={setQuery}
          refreshing={networkStatus === NetworkStatus.refetch}
          onRefresh={() => void withToast(refetch, 'The list is up to date.')}
        />
      )}
      <Panel>
        {content()}
        <Pagination {...pagination} />
      </Panel>
      {details && <CertificateDetails monitor={details} onClose={() => setDetailsId(null)} />}
    </>
  );
}
