import type { Metadata } from 'next';
import { CreateContactGroup } from '@/features/contacts/ContactEditor';

export const metadata: Metadata = { title: 'New contact group' };

export default function Page() {
  return <CreateContactGroup />;
}
