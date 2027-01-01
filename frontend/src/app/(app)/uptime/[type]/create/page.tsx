import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isMonitorType } from '@/features/monitors/config';
import { CreateMonitor } from '@/features/monitors/MonitorEditor';

export const metadata: Metadata = { title: 'New monitor' };

export default async function CreateMonitorPage({ params }: PageProps<'/uptime/[type]/create'>) {
  const { type } = await params;
  if (!isMonitorType(type)) notFound();
  return <CreateMonitor type={type} />;
}
