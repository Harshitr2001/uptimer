import type { Metadata } from 'next';
import { ContactGroups } from '@/features/contacts/ContactGroups';

export const metadata: Metadata = { title: 'Contact groups' };

export default function Page() {
  return <ContactGroups />;
}
