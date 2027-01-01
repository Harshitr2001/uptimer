'use client';

import { useMutation } from '@apollo/client/react';
import { Hash, Mail, Plus, Send, Users } from 'lucide-react';
import { toast } from 'sonner';
import { RowActions } from '@/components/RowActions';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Panel } from '@/components/ui/Panel';
import { DELETE_CONTACT_GROUP, SEND_TEST_ALERT, type ContactGroup } from '@/graphql/contacts';
import { errorMessage } from '@/lib/errors';
import { contactChannels, contactEmails } from './contact';
import { useContactGroups } from './useContactGroups';

const newGroup = (
  <ButtonLink href="/contact/create" variant="primary" icon={Plus}>
    New contact group
  </ButtonLink>
);

function ContactRow({ group }: { group: ContactGroup }) {
  const { id, groupName } = group;
  const [sendTest, { loading }] = useMutation(SEND_TEST_ALERT);
  const [remove] = useMutation(DELETE_CONTACT_GROUP, {
    update: (cache) => {
      cache.evict({ id: cache.identify({ __typename: 'NotificationResult', id }) });
      cache.gc();
    }
  });

  const test = async () => {
    try {
      const { data } = await sendTest({ variables: { notificationId: Number(id) } });
      const { sent, failed } = data?.sendTestNotification ?? { sent: 0, failed: 0 };
      const text = `Test alert for ${groupName}: ${sent} sent, ${failed} failed.`;
      if (failed > 0) toast.error(text);
      else toast.success(text);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="truncate font-medium">{groupName}</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
          {contactEmails(group).map((email) => (
            <li key={email} className="flex min-w-0 items-center gap-1.5">
              <Mail size={14} aria-label="Email" className="shrink-0" />
              <span className="break-all">{email}</span>
            </li>
          ))}
          {contactChannels(group).map((channel, index) => (
            <li key={`${channel.webhookUrl}-${index}`} className="flex min-w-0 items-center gap-1.5">
              <Hash size={14} aria-label="Slack channel" className="shrink-0" />
              <span className="break-all">{channel.name.replace(/^#/, '')}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center gap-1">
        <Button icon={Send} loading={loading} onClick={() => void test()}>
          Send test alert
        </Button>
        <RowActions
          name={groupName}
          editHref={`/contact/edit/${id}`}
          deleteWarning="This only works when no monitor uses the group. It cannot be undone."
          onDelete={() => remove({ variables: { notificationId: id } })}
        />
      </div>
    </li>
  );
}

export function ContactGroups() {
  const { groups, error, refetch } = useContactGroups();
  return (
    <>
      <PageHeader title="Contact groups" description="Who gets a message when a monitor goes down or recovers.">
        {newGroup}
      </PageHeader>
      <Panel>
        {error && <ErrorState message={errorMessage(error)} onRetry={refetch} />}
        {!groups && !error && <LoadingRows />}
        {groups?.length === 0 && (
          <EmptyState icon={Users} title="No contact groups yet" action={newGroup}>
            Every monitor needs one, so add a group first.
          </EmptyState>
        )}
        {groups && groups.length > 0 && (
          <ul className="divide-y divide-line">
            {groups.map((group) => (
              <ContactRow key={group.id} group={group} />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
