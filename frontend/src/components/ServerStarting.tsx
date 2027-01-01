'use client';

import { LoaderCircle } from 'lucide-react';
import { useServerStarting } from '@/lib/server';

/** The free server sleeps when nobody uses it. This explains the wait. */
export function ServerStarting() {
  const starting = useServerStarting();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex justify-center md:bottom-6">
      {starting && (
        <div className="flex max-w-md items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-lg">
          <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin text-accent" aria-hidden />
          <p>
            <span className="block font-semibold">Starting the server</span>
            <span className="text-muted">It sleeps when nobody uses it. This can take up to a minute.</span>
          </p>
        </div>
      )}
    </div>
  );
}
