import type { Metadata } from 'next';
import { Dashboard } from '@/features/monitors/Dashboard';

export const metadata: Metadata = { title: 'Monitors' };

export default function DashboardPage() {
  return <Dashboard />;
}
