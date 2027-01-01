import type { Metadata } from 'next';
import { EditSslMonitor } from '@/features/ssl/SslEditor';

export const metadata: Metadata = { title: 'Edit SSL monitor' };

export default async function Page({ params }: PageProps<'/ssl/edit/[monitorId]'>) {
  const { monitorId } = await params;
  return <EditSslMonitor monitorId={monitorId} />;
}
