import { useState } from 'react';
import type { z } from 'zod';

export type FieldErrors = Record<string, string>;

const collectErrors = (error: z.ZodError): FieldErrors => {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0] ?? '')] ??= issue.message;
  }
  return errors;
};

/**
 * Form state checked with a zod schema. Errors show after the first submit, clear while
 * typing, and the first wrong field gets the focus. Fields are found by their name.
 */
export function useForm<S extends z.ZodType<unknown, object>>(schema: S, initial: z.input<S>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const setValue = <K extends keyof z.input<S>>(name: K, value: z.input<S>[K]) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      const rest = { ...current };
      delete rest[String(name)];
      return rest;
    });
  };

  const handleSubmit = (onValid: (data: z.output<S>) => Promise<void>) => async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const inputs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[name]'));
    if (submitting) return;
    const result = schema.safeParse(values);
    if (!result.success) {
      const found = collectErrors(result.error);
      setErrors(found);
      inputs.find((input) => (input.getAttribute('name') ?? '') in found)?.focus();
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onValid(result.data);
    } finally {
      setSubmitting(false);
    }
  };

  return { values, errors, submitting, setValue, handleSubmit };
}
