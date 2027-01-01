'use client';

import { ApolloProvider } from '@apollo/client/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { createApolloClient } from '@/lib/apollo';
import { ServerStarting } from './ServerStarting';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createApolloClient);
  // The first version of the site kept a copy of the user's data here.
  useEffect(() => {
    try {
      localStorage.removeItem('apollo-cache-persist');
    } catch {
      // Storage can be blocked, and then there is nothing to remove.
    }
  }, []);

  return (
    <ApolloProvider client={client}>
      {children}
      <ServerStarting />
      <Toaster
        position="bottom-right"
        mobileOffset={{ bottom: 76 }}
        toastOptions={{ style: { background: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--line)' } }}
      />
    </ApolloProvider>
  );
}
