import { FileQuestion } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Panel';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <EmptyState icon={FileQuestion} title="Page not found" action={<ButtonLink href="/">Go to the start page</ButtonLink>}>
        The link may be old, or the address has a typo.
      </EmptyState>
    </main>
  );
}
