import { Dialog } from '@/components/ui/Dialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { SslMonitor } from '@/graphql/ssl';
import { formatDateTime } from '@/lib/format';
import { parseCertificate } from './certificate';

export function CertificateDetails({ monitor, onClose }: { monitor: SslMonitor; onClose: () => void }) {
  const certificate = parseCertificate(monitor);
  const groups: { title: string; rows: [string, string | undefined][] }[] = [
    {
      title: 'Certificate',
      rows: [
        ['Host', certificate.host ?? monitor.url.replace('https://', '')],
        ['Issued', certificate.validFrom ? formatDateTime(certificate.validFrom) : undefined],
        ['Expires', certificate.validTo ? formatDateTime(certificate.validTo) : undefined],
        ['Problem', certificate.reason]
      ]
    },
    {
      title: 'Issued to',
      rows: [
        ['Common name', certificate.subjectName],
        ['Organization', certificate.subjectOrganization],
        ['Valid for', certificate.names.join(', ')]
      ]
    },
    {
      title: 'Issued by',
      rows: [
        ['Common name', certificate.issuerName],
        ['Organization', certificate.issuerOrganization],
        ['Country', certificate.issuerCountry]
      ]
    }
  ];

  return (
    <Dialog title={monitor.name} onClose={onClose}>
      <StatusBadge state={certificate.state} label={certificate.summary} />
      {groups
        .map(({ title, rows }) => ({ title, known: rows.filter(([, value]) => value) }))
        .filter(({ known }) => known.length > 0)
        .map(({ title, known }) => (
          <section key={title} className="mt-5">
            <h3 className="mb-1 font-semibold">{title}</h3>
            <dl className="divide-y divide-line">
              {known.map(([name, value]) => (
                <div key={name} className="grid gap-x-4 py-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
                  <dt className="text-muted">{name}</dt>
                  <dd className="max-h-32 overflow-y-auto break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
    </Dialog>
  );
}
