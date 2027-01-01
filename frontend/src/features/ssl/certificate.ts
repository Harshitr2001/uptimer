import type { State } from '@/components/ui/StatusBadge';
import type { SslMonitor } from '@/graphql/ssl';
import { parseTime } from '@/lib/format';
import { isRecord, isString, parseJson } from '@/lib/json';

export interface Certificate {
  state: State;
  /** "Valid", "Expires in 12 days". */
  summary: string;
  reason?: string;
  host?: string;
  names: string[];
  subjectName?: string;
  subjectOrganization?: string;
  issuerName?: string;
  issuerOrganization?: string;
  issuerCountry?: string;
  validFrom: Date | null;
  validTo: Date | null;
}

const days = (count: number) => `${count} day${count === 1 ? '' : 's'}`;
const optional = (value: unknown) => (isString(value) && value ? value : undefined);
const record = (value: unknown) => (isRecord(value) ? value : {});

const parseNames = (validFor: unknown, sans: unknown): string[] => {
  if (Array.isArray(validFor)) return validFor.filter(isString);
  const list = optional(validFor) ?? optional(sans) ?? '';
  return list.split(',').map((name) => name.replace(/^\s*(DNS|IP Address):/, '').trim()).filter(Boolean);
};

const parseDays = (value: unknown): number | null => {
  const count = value === undefined || value === null || value === '' ? NaN : Number(value);
  return Number.isNaN(count) ? null : count;
};

/** The server sets status 1 for the last 14 days. Its type is "success" while there is plenty of time left. */
const judge = (
  status: number | null,
  type: string | undefined,
  daysLeft: number | null
): Pick<Certificate, 'state' | 'summary'> => {
  if (daysLeft === null) return { state: 'down', summary: 'Check failed' };
  if (daysLeft < 0) return { state: 'down', summary: `Expired ${days(-daysLeft)} ago` };
  if (type === 'error') return { state: 'down', summary: 'Not trusted' };
  if (type === 'success') return { state: 'up', summary: 'Valid' };
  return { state: status === 1 ? 'down' : 'warn', summary: `Expires in ${days(daysLeft)}` };
};

/**
 * Reads the JSON in SslMonitor.info. A failed check can store an error there instead of a
 * certificate, so every field may be missing.
 */
export const parseCertificate = (monitor: Pick<SslMonitor, 'info' | 'active' | 'status' | 'reason'>): Certificate => {
  const info = record(parseJson(monitor.info));
  const subject = record(info.subject);
  const issuer = record(info.issuer);
  const dates = record(info.info);
  const parsed = {
    reason: optional(monitor.reason) ?? optional(info.reason) ?? optional(info.message),
    host: optional(info.host),
    names: parseNames(info.validFor, subject.sans),
    subjectName: optional(subject.common_name),
    subjectOrganization: optional(subject.org),
    issuerName: optional(issuer.common_name),
    issuerOrganization: optional(issuer.org),
    issuerCountry: optional(issuer.country),
    validFrom: parseTime(optional(dates.validFrom)),
    validTo: parseTime(optional(dates.validTo))
  };

  if (!monitor.active) return { ...parsed, state: 'paused', summary: 'Paused' };
  if (!monitor.info) return { ...parsed, state: 'pending', summary: 'Waiting for first check' };
  return { ...parsed, ...judge(monitor.status, optional(info.type), parseDays(dates.daysLeft)) };
};
