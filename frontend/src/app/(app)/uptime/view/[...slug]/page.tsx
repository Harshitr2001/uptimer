import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isMonitorType } from '@/features/monitors/config';
import { toRange } from '@/features/monitors/monitor';
import { MonitorPage } from '@/features/monitors/MonitorPage';

export const metadata: Metadata = { title: 'Monitor' };

/** /uptime/view/<type>/<id>/<hours> */
export default async function ViewMonitorPage({ params }: PageProps<'/uptime/view/[...slug]'>) {
  const { slug } = await params;
  const [type, monitorId, hours] = slug;
  if (!isMonitorType(type) || !/^\d+$/.test(monitorId ?? '')) notFound();
  return <MonitorPage type={type} monitorId={Number(monitorId)} range={toRange(hours)} />;
}
