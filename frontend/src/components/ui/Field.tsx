import clsx from 'clsx';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';

const CONTROL =
  'w-full rounded-md border bg-surface px-3 text-base text-ink placeholder:text-muted disabled:opacity-60 sm:text-sm';

const controlClass = (error?: string, className?: string) =>
  clsx(CONTROL, error ? 'border-down' : 'border-line-strong', className);

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
}

interface ControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

/** Label, control, hint and error, wired together for screen readers. */
function Field({ label, hint, error, optional, children }: FieldProps & { children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children({ id, 'aria-describedby': described || undefined, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-down">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[0.8125rem] text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

type Props<T extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<T>, 'id'> & FieldProps;

export function TextField({ label, hint, error, optional, className, ...props }: Props<'input'>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {(control) => <input type="text" {...props} {...control} className={controlClass(error, clsx('h-10', className))} />}
    </Field>
  );
}

export function PasswordField({ label, hint, error, optional, ...props }: Props<'input'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {(control) => (
        <div className="relative">
          <input {...props} {...control} type={visible ? 'text' : 'password'} className={controlClass(error, 'h-10 pr-11')} />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted hover:text-ink"
          >
            <Icon size={16} aria-hidden />
          </button>
        </div>
      )}
    </Field>
  );
}

export function TextAreaField({ label, hint, error, optional, ...props }: Props<'textarea'>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {(control) => (
        <textarea
          rows={3}
          spellCheck={false}
          {...props}
          {...control}
          className={controlClass(error, 'py-2 font-mono sm:text-[0.8125rem]')}
        />
      )}
    </Field>
  );
}

export interface Option {
  value: string;
  label: string;
}

export function SelectField({
  label,
  hint,
  error,
  optional,
  options,
  ...props
}: Props<'select'> & { options: readonly Option[] }) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {(control) => (
        <div className="relative">
          <select {...props} {...control} className={controlClass(error, 'h-10 appearance-none pr-9')}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden className="pointer-events-none absolute top-3 right-3 text-muted" />
        </div>
      )}
    </Field>
  );
}

export function CheckboxField({
  label,
  hint,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className={clsx('flex cursor-pointer items-start gap-3', className)}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 cursor-pointer accent-accent" {...props} />
      <span className="min-w-0">
        <span className="block font-medium break-words">{label}</span>
        {hint && <span className="block text-[0.8125rem] break-words text-muted">{hint}</span>}
      </span>
    </label>
  );
}
