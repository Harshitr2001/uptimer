import type { LucideIcon } from 'lucide-react';
import { z } from 'zod';
import type { Option } from '@/components/ui/Field';
import { formatInterval } from '@/lib/format';

/** What the inputs hold. Every monitor type uses a part of these. */
export interface MonitorFormValues {
  name: string;
  url: string;
  port: string;
  notificationId: string;
  frequency: string;
  alertThreshold: string;
  active: boolean;
  method: string;
  headers: string;
  body: string;
  httpAuthMethod: string;
  basicAuthUser: string;
  basicAuthPass: string;
  bearerToken: string;
  timeout: string;
  redirects: string;
  responseTime: string;
  statusCode: string;
  contentType: string;
  connection: string;
}

export type FormInput = Partial<MonitorFormValues>;
type TextName = Exclude<keyof MonitorFormValues, 'active'>;

export interface FieldConfig {
  name: TextName;
  label: string;
  kind?: 'text' | 'number' | 'password' | 'textarea' | 'select';
  hint?: string;
  placeholder?: string;
  optional?: boolean;
  options?: readonly Option[];
  /** Half of the row on wide screens. */
  half?: boolean;
  /** The field only shows when this is true. */
  when?: (values: FormInput) => boolean;
}

export interface SectionConfig {
  title: string;
  fields: FieldConfig[];
}

export interface BaseOutput {
  name: string;
  url: string;
  notificationId: number;
  frequency: number;
  alertThreshold: number;
  active: boolean;
}

/** One monitor type: what its form shows, how it starts and how it is checked. */
export interface MonitorConfig<Output extends BaseOutput = BaseOutput> {
  label: string;
  icon: LucideIcon;
  sections: SectionConfig[];
  defaults: FormInput;
  schema: z.ZodType<Output, FormInput>;
}

export const wholeNumber = (min: number, max: number) => {
  const message = `Enter a whole number from ${min} to ${max}.`;
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => value >= min && value <= max, message);
};

export const baseShape = {
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use at most 100 characters.'),
  notificationId: z.string().regex(/^[1-9]\d*$/, 'Choose a contact group.').transform(Number),
  frequency: z.string().transform(Number),
  alertThreshold: wholeNumber(0, 100),
  active: z.boolean()
};

export const baseDefaults: FormInput = {
  name: '',
  url: '',
  notificationId: '',
  frequency: '60',
  alertThreshold: '1',
  active: true
};

export const toOptions = (seconds: number[]): Option[] =>
  seconds.map((value) => ({ value: String(value), label: `Every ${formatInterval(value)}` }));

export const nameField: FieldConfig = { name: 'name', label: 'Name', placeholder: 'Shop website' };

/** The contact group options are filled in by the form, because they come from the API. */
export const scheduleSection = (frequencies: number[]): SectionConfig => ({
  title: 'Schedule and alerts',
  fields: [
    { name: 'frequency', label: 'Interval', kind: 'select', options: toOptions(frequencies), half: true },
    { name: 'notificationId', label: 'Contact group', kind: 'select', half: true },
    {
      name: 'alertThreshold',
      label: 'Failed checks before an alert',
      kind: 'number',
      hint: 'The contact group gets one message after this many failures in a row, and one when it works again. 0 turns alerts off.'
    }
  ]
});
