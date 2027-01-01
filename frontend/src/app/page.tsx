import { Activity, Bell, Megaphone, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { StatusBars, type StatusBar } from '@/components/StatusBars';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ButtonLink } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LeaveWhenSignedIn } from '@/features/auth/session';

const FEATURES = [
  {
    icon: Activity,
    title: 'Websites, ports and databases',
    text: 'Checks HTTP, TCP, MongoDB and Redis, from every 10 seconds to once a day.'
  },
  {
    icon: ShieldCheck,
    title: 'SSL certificates',
    text: 'Shows how long a certificate is still valid and warns you before it expires.'
  },
  { icon: Bell, title: 'Alerts', text: 'Sends email and Slack messages when a service goes down, and again when it recovers.' },
  { icon: Megaphone, title: 'Public status page', text: 'One link that shows your users what is up, without a login.' }
];

const example = (failed: number[] = []): StatusBar[] =>
  Array.from({ length: 30 }, (_, index) => ({ key: String(index), state: failed.includes(index) ? 'down' : 'up' }));

const EXAMPLES = [
  { name: 'Shop website', detail: '142 ms', state: 'up', bars: example([11]) },
  { name: 'Orders database', detail: '18 ms', state: 'up', bars: example() },
  { name: 'Mail server', detail: 'No answer', state: 'down', bars: example([27, 28, 29]) }
] as const;

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-6">
      <LeaveWhenSignedIn to="/status" />
      <header className="flex h-16 items-center justify-between gap-2">
        <Brand />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <ButtonLink href="/login" variant="ghost">
            Log in
          </ButtonLink>
        </div>
      </header>

      <main className="flex-1 pb-16">
        <div className="grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Know when your service goes down</h1>
            <p className="mt-4 max-w-md text-base text-muted">
              Uptimer checks your websites, servers and databases on a schedule, keeps the history, and sends a message when
              something stops working.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/create-account" variant="primary">
                Create an account
              </ButtonLink>
              <ButtonLink href="/login">Log in</ButtonLink>
            </div>
          </div>

          <figure className="min-w-0 rounded-lg border border-line bg-surface">
            <ul className="divide-y divide-line">
              {EXAMPLES.map(({ name, detail, state, bars }) => (
                <li key={name} className="p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                    <span className="text-muted tabular-nums">{detail}</span>
                    <StatusBadge state={state} />
                  </div>
                  <StatusBars label={`Example history of ${name}`} bars={bars} />
                </li>
              ))}
            </ul>
            <figcaption className="border-t border-line px-4 py-2 text-xs text-muted">Example data</figcaption>
          </figure>
        </div>

        <ul className="grid gap-x-10 gap-y-8 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-8">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={20} className="text-accent" aria-hidden />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
