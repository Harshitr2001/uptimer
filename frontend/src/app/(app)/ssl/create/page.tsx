import type { Metadata } from 'next';
import { CreateSslMonitor } from '@/features/ssl/SslEditor';

export const metadata: Metadata = { title: 'New SSL monitor' };

export default function Page() {
  return <CreateSslMonitor />;
}
