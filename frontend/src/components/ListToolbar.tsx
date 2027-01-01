import { RefreshCw, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from './ui/Button';

interface Props {
  query: string;
  onQuery: (query: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  children?: ReactNode;
}

export function ListToolbar({ query, onQuery, onRefresh, refreshing, children }: Props) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="relative min-w-44 flex-1 sm:max-w-xs">
        <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input
          type="search"
          aria-label="Search by name or address"
          placeholder="Search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          className="h-9 w-full rounded-md border border-line-strong bg-surface pr-3 pl-9 text-base placeholder:text-muted sm:text-sm"
        />
      </div>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <IconButton
          icon={RefreshCw}
          label="Refresh"
          disabled={refreshing}
          onClick={onRefresh}
          className={refreshing ? '[&_svg]:animate-spin' : undefined}
        />
      </div>
    </div>
  );
}
