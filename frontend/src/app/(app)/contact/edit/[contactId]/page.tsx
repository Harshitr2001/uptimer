import type { Metadata } from 'next';
import { EditContactGroup } from '@/features/contacts/ContactEditor';

export const metadata: Metadata = { title: 'Edit contact group' };

export default async function Page({ params }: PageProps<'/contact/edit/[contactId]'>) {
  const { contactId } = await params;
  return <EditContactGroup contactId={contactId} />;
}
