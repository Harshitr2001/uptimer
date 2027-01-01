'use client';

import { useMutation } from '@apollo/client/react';
import { useRouter } from 'next/navigation';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/Panel';
import { useUser } from '@/features/auth/session';
import { CREATE_CONTACT_GROUP, UPDATE_CONTACT_GROUP } from '@/graphql/contacts';
import { errorMessage } from '@/lib/errors';
import { withToast } from '@/lib/withToast';
import { ContactForm, type ContactOutput } from './ContactForm';
import { useContactGroups } from './useContactGroups';

export function CreateContactGroup() {
  const user = useUser();
  const router = useRouter();
  const [createGroup] = useMutation(CREATE_CONTACT_GROUP);

  const save = async (output: ContactOutput) => {
    const variables = { group: { ...output, userId: user.id } };
    if (await withToast(() => createGroup({ variables }), `${output.groupName} was created.`)) router.push('/contact');
  };

  return (
    <>
      <PageHeader title="New contact group" />
      <ContactForm onSave={save} />
    </>
  );
}

export function EditContactGroup({ contactId }: { contactId: string }) {
  const user = useUser();
  const router = useRouter();
  const { groups, error, refetch } = useContactGroups();
  const [updateGroup] = useMutation(UPDATE_CONTACT_GROUP);
  const group = groups?.find(({ id }) => id === contactId);

  const save = async (output: ContactOutput) => {
    const variables = { notificationId: contactId, group: { ...output, userId: user.id } };
    if (await withToast(() => updateGroup({ variables }), `${output.groupName} was saved.`)) router.push('/contact');
  };

  return (
    <>
      <PageHeader title="Edit contact group" />
      {error && <ErrorState message={errorMessage(error)} onRetry={refetch} />}
      {!groups && !error && <LoadingRows />}
      {groups && !group && <ErrorState message="This contact group does not exist." />}
      {group && <ContactForm saved={group} onSave={save} />}
    </>
  );
}
