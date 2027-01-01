'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { Incident } from '@/graphql/monitors';
import { formatDateTime, formatDuration } from '@/lib/format';

const SHOWN = 5;

export function IncidentsPanel({ incidents }: { incidents: Incident[] }) {
  const [all, setAll] = useState(false);
  const visible = all ? incidents : incidents.slice(0, SHOWN);

  return (
    <Panel title="Incidents">
      {incidents.length === 0 && <p className="px-4 py-6 text-muted">No failed checks in this period.</p>}
      <ul className="divide-y divide-line">
        {visible.map((incident) => (
          <li key={incident.startedAt} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
            <StatusBadge state={incident.endedAt ? 'up' : 'down'} label={incident.endedAt ? 'Resolved' : 'Ongoing'} />
            <div className="min-w-0 flex-1 basis-60">
              <p className="break-words">{incident.message || 'The check failed.'}</p>
              <p className="text-[0.8125rem] text-muted">
                {formatDateTime(incident.startedAt)}, {incident.checks} failed {incident.checks === 1 ? 'check' : 'checks'}
              </p>
            </div>
            <p className="tabular-nums">
              {formatDuration(incident.startedAt, incident.endedAt ?? new Date())}
              {!incident.endedAt && ' so far'}
            </p>
          </li>
        ))}
      </ul>
      {incidents.length > SHOWN && !all && (
        <div className="border-t border-line p-2 text-center">
          <Button variant="ghost" onClick={() => setAll(true)}>
            Show all {incidents.length}
          </Button>
        </div>
      )}
    </Panel>
  );
}
