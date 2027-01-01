import type { Metadata } from 'next';
import { PublicStatusPage } from '@/features/status-page/PublicStatusPage';

export const metadata: Metadata = { title: 'Status' };

/** Loaded in the browser, because a sleeping server can take longer to start than a page may. */
export default async function Page({ params }: PageProps<'/s/[slug]'>) {
  const { slug } = await params;
  return <PublicStatusPage slug={slug} />;
}
