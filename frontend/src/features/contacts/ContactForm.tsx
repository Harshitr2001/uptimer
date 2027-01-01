'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button, ButtonLink, IconButton } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import type { ContactGroup, SlackChannel } from '@/graphql/contacts';
import { channelSchema, contactChannels, contactEmails, emailSchema, EMPTY_CHANNEL, type ChannelValues } from './contact';

export interface ContactOutput {
  groupName: string;
  emails: string;
  slack: string;
}

interface Props {
  saved?: ContactGroup;
  onSave: (output: ContactOutput) => Promise<void>;
}

type Errors = Partial<Record<'groupName' | 'email' | keyof ChannelValues, string>>;

/** Text in the entry fields waits until it is added. Saving also adds what is still typed in. */
export function ContactForm({ saved, onSave }: Props) {
  const [groupName, setGroupName] = useState(saved?.groupName ?? '');
  const [emails, setEmails] = useState(() => (saved ? contactEmails(saved) : []));
  const [channels, setChannels] = useState<SlackChannel[]>(() => (saved ? contactChannels(saved) : []));
  const [email, setEmail] = useState('');
  const [channel, setChannel] = useState(EMPTY_CHANNEL);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const report = (found: Errors) => setErrors((current) => ({ ...current, ...found }));

  /** The new list, or nothing when the typed text is wrong. */
  const addEmail = (): string[] | undefined => {
    const result = emailSchema.safeParse(email.trim().toLowerCase());
    if (!result.success) {
      report({ email: result.error.issues[0].message });
      return undefined;
    }
    const next = emails.includes(result.data) ? emails : [...emails, result.data];
    setEmails(next);
    setEmail('');
    return next;
  };

  const addChannel = (): SlackChannel[] | undefined => {
    const result = channelSchema.safeParse(channel);
    if (!result.success) {
      report(Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message])));
      return undefined;
    }
    const next = [...channels, result.data];
    setChannels(next);
    setChannel(EMPTY_CHANNEL);
    return next;
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = groupName.trim();
    const channelStarted = Object.values(channel).some((value) => value.trim());
    const allEmails = email.trim() ? addEmail() : emails;
    const allChannels = channelStarted ? addChannel() : channels;
    if (!name) report({ groupName: 'Enter a name.' });
    if (!name || !allEmails || !allChannels) return;
    if (allEmails.length + allChannels.length === 0) {
      report({ email: 'Add at least one email address or Slack channel.' });
      return;
    }

    setSaving(true);
    await onSave({ groupName: name, emails: JSON.stringify(allEmails), slack: JSON.stringify(allChannels) });
    setSaving(false);
  };

  const channelField = (name: keyof ChannelValues) => ({
    name,
    value: channel[name],
    error: errors[name],
    autoComplete: 'off',
    onChange: (event: { target: { value: string } }) => {
      setChannel({ ...channel, [name]: event.target.value });
      report({ [name]: undefined });
    }
  });

  return (
    <form onSubmit={save} noValidate className="max-w-3xl space-y-4">
      <Panel title="Group">
        <div className="space-y-5 p-4">
          <TextField
            label="Name"
            name="groupName"
            placeholder="On-call team"
            value={groupName}
            error={errors.groupName}
            onChange={(event) => {
              setGroupName(event.target.value);
              report({ groupName: undefined });
            }}
          />
          {emails.length > 0 && (
            <ul aria-label="Email addresses" className="flex flex-wrap gap-2">
              {emails.map((item) => (
                <li key={item} className="flex max-w-full items-center rounded-md border border-line bg-raised pl-3">
                  <span className="truncate">{item}</span>
                  <IconButton
                    icon={X}
                    label={`Remove ${item}`}
                    onClick={() => setEmails(emails.filter((other) => other !== item))}
                  />
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                label="Add an email address"
                name="email"
                type="email"
                placeholder="oncall@example.com"
                value={email}
                error={errors.email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  report({ email: undefined });
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && email.trim()) {
                    event.preventDefault();
                    addEmail();
                  }
                }}
              />
            </div>
            <Button icon={Plus} className="mt-[1.6875rem] h-10" onClick={addEmail}>
              Add
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Slack (optional)">
        <div className="space-y-5 p-4">
          {channels.length > 0 && (
            <ul aria-label="Slack channels" className="divide-y divide-line rounded-md border border-line">
              {channels.map((item, index) => (
                <li key={`${item.webhookUrl}-${index}`} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.name}</p>
                    {item.memberIds && <p className="truncate text-[0.8125rem] text-muted">Mentions {item.memberIds}</p>}
                  </div>
                  <IconButton
                    icon={X}
                    label={`Remove ${item.name}`}
                    onClick={() => setChannels(channels.filter((_, other) => other !== index))}
                  />
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <TextField label="Channel name" placeholder="#alerts" {...channelField('name')} />
            <TextField
              label="Member IDs to mention"
              optional
              placeholder="U012AB3CD, U045EF6GH"
              hint="From a Slack profile, “Copy member ID”."
              {...channelField('memberIds')}
            />
            <div className="sm:col-span-2">
              <TextField
                label="Webhook URL"
                placeholder="https://hooks.slack.com/services/…"
                hint="Create an incoming webhook in your Slack workspace and paste its URL."
                {...channelField('webhookUrl')}
              />
            </div>
          </div>
          <Button icon={Plus} onClick={addChannel}>
            Add channel
          </Button>
        </div>
      </Panel>

      <div className="flex justify-end gap-2 pt-2">
        <ButtonLink href="/contact">Cancel</ButtonLink>
        <Button type="submit" variant="primary" loading={saving}>
          {saved ? 'Save changes' : 'Create group'}
        </Button>
      </div>
    </form>
  );
}
