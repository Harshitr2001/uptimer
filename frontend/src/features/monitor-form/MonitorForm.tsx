'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CheckboxField, PasswordField, SelectField, TextAreaField, TextField, type Option } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { useForm } from '@/lib/useForm';
import { toOptions, type BaseOutput, type FieldConfig, type FormInput, type MonitorConfig } from './fields';

interface Props<Output extends BaseOutput> {
  config: MonitorConfig<Output>;
  /** Saved values. Leave out for a new monitor. */
  saved?: FormInput;
  contactGroups: Option[];
  cancelHref: string;
  onSave: (output: Output) => Promise<void>;
}

const withCurrent = (options: readonly Option[], current: string): readonly Option[] =>
  !current || options.some((option) => option.value === current) ? options : [...options, ...toOptions([Number(current)])];

export function MonitorForm<Output extends BaseOutput>({ config, saved, contactGroups, cancelHref, onSave }: Props<Output>) {
  const form = useForm<MonitorConfig<Output>['schema']>(config.schema, {
    ...config.defaults,
    notificationId: contactGroups[0]?.value ?? '',
    ...saved
  });

  const optionsFor = (field: FieldConfig): readonly Option[] => {
    if (field.name === 'notificationId') return [{ value: '', label: 'Choose a group' }, ...contactGroups];
    if (field.name === 'frequency') return withCurrent(field.options ?? [], form.values.frequency ?? '');
    return field.options ?? [];
  };

  const renderField = (field: FieldConfig) => {
    const { name, kind = 'text', label, hint, placeholder, optional } = field;
    const props = {
      name,
      label,
      hint,
      optional,
      error: form.errors[name],
      value: form.values[name] ?? '',
      onChange: (event: { target: { value: string } }) => form.setValue(name, event.target.value)
    };
    switch (kind) {
      case 'select':
        return <SelectField {...props} options={optionsFor(field)} />;
      case 'textarea':
        return <TextAreaField {...props} placeholder={placeholder} />;
      case 'password':
        return <PasswordField {...props} autoComplete="off" />;
      default:
        return (
          <TextField
            {...props}
            placeholder={placeholder}
            inputMode={kind === 'number' ? 'numeric' : undefined}
            autoComplete="off"
            spellCheck={false}
          />
        );
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSave)} noValidate className="max-w-3xl space-y-4">
      {contactGroups.length === 0 && (
        <p className="rounded-md bg-warn-soft px-3 py-2 text-warn">
          A monitor needs a contact group.{' '}
          <Link href="/contact/create" className="font-medium underline">
            Create one first
          </Link>
          .
        </p>
      )}
      {config.sections.map((section) => (
        <Panel key={section.title} title={section.title}>
          <div className="grid gap-x-4 gap-y-5 p-4 sm:grid-cols-2">
            {section.fields
              .filter((field) => !field.when || field.when(form.values))
              .map((field) => (
                <div key={field.name} className={clsx('min-w-0', !field.half && 'sm:col-span-2')}>
                  {renderField(field)}
                </div>
              ))}
          </div>
        </Panel>
      ))}
      {!saved && (
        <CheckboxField
          label="Start checking right away"
          hint="Without this, the monitor is saved as paused."
          checked={form.values.active ?? true}
          onChange={(event) => form.setValue('active', event.target.checked)}
        />
      )}
      <div className="flex justify-end gap-2 pt-2">
        <ButtonLink href={cancelHref}>Cancel</ButtonLink>
        <Button type="submit" variant="primary" loading={form.submitting}>
          {saved ? 'Save changes' : 'Create monitor'}
        </Button>
      </div>
    </form>
  );
}
