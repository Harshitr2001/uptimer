'use client';

import { useApolloClient, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Field';
import { CURRENT_USER, LOGIN, REGISTER, type User } from '@/graphql/auth';
import { errorMessage } from '@/lib/errors';
import { useForm } from '@/lib/useForm';
import { loginSchema, registerSchema } from './schemas';
import { useLeaveWhenSignedIn } from './session';

function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-md bg-down-soft px-3 py-2 text-down">
      {errorMessage(error)}
    </p>
  );
}

function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="w-full max-w-sm">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-6">{children}</div>
      <p className="mt-6 text-muted">{footer}</p>
    </div>
  );
}

const linkClass = 'font-medium text-accent underline underline-offset-2';

/** SessionGuard reads the user from the cache, so the next page opens without asking again. */
function useSignIn(next: string) {
  useLeaveWhenSignedIn(next);
  const client = useApolloClient();
  const router = useRouter();
  return async (user: User) => {
    await client.clearStore();
    client.writeQuery({ query: CURRENT_USER, data: { checkCurrentUser: { __typename: 'CurrentUserResponse', user } } });
    router.replace(next);
  };
}

export function LoginForm({ next }: { next: string }) {
  const signIn = useSignIn(next);
  const [login, { error }] = useMutation(LOGIN);
  const form = useForm(loginSchema, { username: '', password: '' });

  const submit = form.handleSubmit(async (variables) => {
    const { data } = await login({ variables }).catch(() => ({ data: undefined }));
    if (data) await signIn(data.loginUser.user);
  });

  return (
    <AuthCard
      title="Log in"
      footer={
        <>
          No account yet?{' '}
          <Link href="/create-account" className={linkClass}>
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError error={error} />
        <TextField
          label="Username or email"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          value={form.values.username}
          error={form.errors.username}
          onChange={(event) => form.setValue('username', event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => form.setValue('password', event.target.value)}
        />
        <Button type="submit" variant="primary" className="w-full" loading={form.submitting}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}

export function RegisterForm() {
  const signIn = useSignIn('/status');
  const [register, { error }] = useMutation(REGISTER);
  const form = useForm(registerSchema, { username: '', email: '', password: '' });

  const submit = form.handleSubmit(async (user) => {
    const { data } = await register({ variables: { user } }).catch(() => ({ data: undefined }));
    if (data) await signIn(data.registerUser.user);
  });

  return (
    <AuthCard
      title="Create an account"
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className={linkClass}>
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError error={error} />
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          value={form.values.username}
          error={form.errors.username}
          onChange={(event) => form.setValue('username', event.target.value)}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          hint="Alerts go to this address. You can change that later."
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => form.setValue('email', event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          hint="8 to 72 characters."
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => form.setValue('password', event.target.value)}
        />
        <Button type="submit" variant="primary" className="w-full" loading={form.submitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
