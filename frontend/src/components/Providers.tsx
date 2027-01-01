'use client';

import { ApolloProvider } from '@apollo/client/react';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { createApolloClient } from '@/lib/apollo';
import { ServerStarting } from './ServerStarting';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createApolloClient);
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
