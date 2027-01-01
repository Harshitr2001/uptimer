import type { Metadata } from 'next';
import { SslMonitors } from '@/features/ssl/SslMonitors';

export const metadata: Metadata = { title: 'SSL certificates' };

export default function Page() {
  return <SslMonitors />;
}
