'use client';

import { useApolloClient, useQuery } from '@apollo/client/react';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { ErrorState, LoadingRows } from '@/components/ui/Panel';
import { CURRENT_USER, LOGOUT, type User } from '@/graphql/auth';
import { errorCode, errorMessage } from '@/lib/errors';

const UserContext = createContext<User | null>(null);

/** The signed-in user. Only works below SessionGuard. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error('useUser needs SessionGuard above it.');
  return user;
}

export function SessionGuard({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useQuery(CURRENT_USER);
  const router = useRouter();
  const pathname = usePathname();
  const user = data?.checkCurrentUser?.user ?? null;
  const signedOut = !user && (data !== undefined || errorCode(error) === 'UNAUTHENTICATED');

  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, router, pathname]);

  if (user) return <UserContext value={user}>{children}</UserContext>;
  if (error && !signedOut) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />;
  return <LoadingRows />;
}

/** Leaves a page for signed-out visitors when somebody is already signed in. */
export function useLeaveWhenSignedIn(to: string) {
  const { data } = useQuery(CURRENT_USER);
  const router = useRouter();
  const signedIn = Boolean(data?.checkCurrentUser?.user);

  useEffect(() => {
    if (signedIn) router.replace(to);
  }, [signedIn, router, to]);
}

export function LeaveWhenSignedIn({ to }: { to: string }) {
  useLeaveWhenSignedIn(to);
  return null;
}

export function useLogout() {
  const client = useApolloClient();
  return async () => {
    await client.mutate({ mutation: LOGOUT });
    // A full page load drops everything that is still in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  };
}
