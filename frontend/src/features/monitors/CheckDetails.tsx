'use client';

import { useQuery } from '@apollo/client/react';
import type { ReactNode } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState, LoadingRows } from '@/components/ui/Panel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CHECK_DETAILS, type Check, type MonitorType } from '@/graphql/monitors';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatResponseTime } from '@/lib/format';
import { isRecord, parseJson } from '@/lib/json';
import type { Range } from './monitor';

/** Headers come as an object, or as Node's raw list of name, value, name, value. */
export const parseHeaders = (value: string | null): [string, string][] => {
  const parsed = parseJson(value);
  if (isRecord(parsed)) return Object.entries(parsed).map(([name, item]) => [name, String(item)]);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((name, index): [string, string][] =>
    index % 2 === 0 ? [[String(name), String(parsed[index + 1] ?? '')]] : []
  );
};

/** Indents JSON bodies and shows every other text as it is. */
export const formatBody = (value: string | null): string => {
  const parsed = parseJson(value);
  if (parsed === undefined) return value ?? '';
  return typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2);
};

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line rounded-md border border-line text-[0.8125rem]">
      {rows.map(([name, value], index) => (
        <div key={`${name}-${index}`} className="grid gap-x-4 px-3 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="break-words text-muted">{name}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const headerRows = (value: string | null): ReactNode => {
  const rows = parseHeaders(value);
  return rows.length > 0 && <Rows rows={rows} />;
};

const bodyBlock = (value: string | null): ReactNode => {
  const text = formatBody(value);
  return (
    text && (
      <pre tabIndex={0} className="max-h-80 overflow-auto rounded-md border border-line bg-raised p-3 font-mono text-xs">
        {text}
      </pre>
    )
  );
};

/** Checks that arrive while the page is open push older ones down, so look a little further. */
const SEARCH_WINDOW = 10;

interface Props {
  check: Check;
  /** Place of the check in the whole period, newest first. */
  position: number;
  type: MonitorType;
  monitorId: number;
  range: Range;
  onClose: () => void;
}

export function CheckDetails({ check, position, type, monitorId, range, onClose }: Props) {
  const { data, error, refetch } = useQuery(CHECK_DETAILS, {
    variables: { type, monitorId: String(monitorId), duration: range, limit: SEARCH_WINDOW, offset: position },
    fetchPolicy: 'no-cache'
  });
  const details = data?.getHeartbeats?.heartbeats.find(({ id }) => id === check.id);

  const overview: [string, ReactNode][] = [
    ['Result', <StatusBadge key="result" state={check.status === 1 ? 'down' : 'up'} />],
    ['Time', formatDateTime(check.timestamp)],
    ['Response time', formatResponseTime(check.responseTime)],
    ['Message', check.message || '–']
  ];
  if (type === 'http') overview.push(['Status code', check.code || '–']);
  if (details?.connection) overview.push(['Connection', details.connection]);

  const sections = details
    ? [
        { title: 'Request headers', content: headerRows(details.reqHeaders) },
        { title: 'Request body', content: bodyBlock(details.reqBody) },
        { title: 'Response headers', content: headerRows(details.resHeaders) },
        { title: 'Response body', content: bodyBlock(details.resBody) }
      ].filter(({ content }) => content)
    : [];

  return (
    <Dialog drawer title="Check details" onClose={onClose}>
      <div className="space-y-6">
        <Rows rows={overview} />
        {!data && !error && <LoadingRows />}
        {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} />}
        {data && !details && (
          <p className="text-muted">The rest of this check could not be found. Refresh the page and try again.</p>
        )}
        {sections.map(({ title, content }) => (
          <section key={title}>
            <h3 className="mb-2 font-semibold">{title}</h3>
            {content}
          </section>
        ))}
      </div>
    </Dialog>
  );
}
