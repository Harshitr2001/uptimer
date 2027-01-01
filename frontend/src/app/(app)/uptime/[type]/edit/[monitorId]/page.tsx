import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isMonitorType } from '@/features/monitors/config';
import { EditMonitor } from '@/features/monitors/MonitorEditor';

export const metadata: Metadata = { title: 'Edit monitor' };

export default async function EditMonitorPage({ params }: PageProps<'/uptime/[type]/edit/[monitorId]'>) {
  const { type, monitorId } = await params;
  if (!isMonitorType(type)) notFound();
  return <EditMonitor type={type} monitorId={monitorId} />;
}
