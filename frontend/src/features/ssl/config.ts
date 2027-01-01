import { ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import {
  baseDefaults,
  baseShape,
  nameField,
  scheduleSection,
  type BaseOutput,
  type FormInput,
  type MonitorConfig
} from '@/features/monitor-form/fields';
import { FREQUENCIES } from '@/features/monitors/config';
import type { SslMonitor } from '@/graphql/ssl';

const SSL_FREQUENCIES = [...FREQUENCIES, 432_000, 604_800, 1_296_000, 2_592_000];

export const SSL_CONFIG: MonitorConfig<BaseOutput> = {
  label: 'SSL certificate',
  icon: ShieldCheck,
  sections: [
    {
      title: 'What to check',
      fields: [
        nameField,
        { name: 'url', label: 'URL', placeholder: 'https://example.com', hint: 'A path after the host is left out.' }
      ]
    },
    scheduleSection(SSL_FREQUENCIES)
  ],
  defaults: { ...baseDefaults, frequency: '86400' },
  schema: z.object({
    ...baseShape,
    url: z
      .string()
      .trim()
      .pipe(z.url({ protocol: /^https$/, error: 'Enter a URL that starts with https://.' }))
      .transform((value) => new URL(value).origin)
  })
};

export const toSslFormValues = (monitor: SslMonitor): FormInput => ({
  name: monitor.name,
  url: monitor.url,
  notificationId: monitor.notifications?.id ?? '',
  frequency: String(monitor.frequency),
  alertThreshold: String(monitor.alertThreshold),
  active: monitor.active ?? false
});
