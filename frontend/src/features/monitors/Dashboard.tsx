'use client';

import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { Activity, LayoutGrid, List, Plus, SearchX } from 'lucide-react';
import { ListToolbar } from '@/components/ListToolbar';
import { ButtonLink } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Panel, StatTile } from '@/components/ui/Panel';
import { Segmented } from '@/components/ui/Segmented';
import { StateIcon } from '@/components/ui/StatusBadge';
import { useUser } from '@/features/auth/session';
import { MONITORS, type Monitor } from '@/graphql/monitors';
import { errorMessage } from '@/lib/errors';
import { formatResponseTime } from '@/lib/format';
import { usePreference } from '@/lib/preferences';
import { usePagedSearch } from '@/lib/usePagedSearch';
import { withToast } from '@/lib/withToast';
import { AutoRefreshToggle } from './AutoRefreshToggle';
import { searchMonitors, summarize } from './monitor';
import { MonitorCards, MonitorRows } from './MonitorList';
import { useLiveMonitors } from './useLiveMonitors';

const NONE: Monitor[] = [];
const NEW_MONITOR = '/uptime/http/create';
const VIEWS = [
  { value: 'list', label: 'List', icon: List },
  { value: 'grid', label: 'Grid', icon: LayoutGrid }
] as const;

function SummaryTiles({ monitors }: { monitors: Monitor[] }) {
  const { up, down, paused, pending, averageResponseTime } = summarize(monitors);
  return (
    <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile
        label="Up"
        value={up}
        icon={<StateIcon state="up" size={14} />}
        note={pending > 0 ? `${pending} waiting for a first check` : undefined}
      />
      <StatTile label="Down" value={down} icon={<StateIcon state="down" size={14} />} />
      <StatTile label="Paused" value={paused} icon={<StateIcon state="paused" size={14} />} />
      <StatTile label="Average response" value={formatResponseTime(averageResponseTime)} />
    </dl>
  );
}

export function Dashboard() {
  const user = useUser();
  const live = useLiveMonitors();
  const [view, setView] = usePreference('monitor-view', ['list', 'grid'] as const);
  const { data, error, networkStatus, refetch } = useQuery(MONITORS, {
    variables: { userId: String(user.id) },
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true
  });
  const monitors = data?.getUserMonitors?.monitors;
  const { query, setQuery, visible, pagination } = usePagedSearch(monitors ?? NONE, searchMonitors);

  const content = () => {
    if (!monitors) {
      return error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} /> : <LoadingRows />;
    }
    if (monitors.length === 0) {
      return (
        <EmptyState
          icon={Activity}
          title="No monitors yet"
          action={
            <ButtonLink href={NEW_MONITOR} variant="primary" icon={Plus}>
              New monitor
            </ButtonLink>
          }
        >
          Add a website, a TCP port or a database, and its checks show up here.
        </EmptyState>
      );
    }
    if (visible.length === 0) {
      return <EmptyState icon={SearchX} title={`Nothing matches “${query}”`} />;
    }
    return view === 'grid' ? <MonitorCards monitors={visible} /> : <MonitorRows monitors={visible} />;
  };

  return (
    <>
      <PageHeader title="Monitors">
        <ButtonLink href={NEW_MONITOR} variant="primary" icon={Plus}>
          New monitor
        </ButtonLink>
      </PageHeader>
      {monitors && monitors.length > 0 && (
        <>
          <SummaryTiles monitors={monitors} />
          <ListToolbar
            query={query}
            onQuery={setQuery}
            refreshing={networkStatus === NetworkStatus.refetch}
            onRefresh={() => void withToast(refetch, 'The list is up to date.')}
          >
            <AutoRefreshToggle live={live} />
            <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
          </ListToolbar>
        </>
      )}
      <Panel>
        {content()}
        <Pagination {...pagination} />
      </Panel>
    </>
  );
}
