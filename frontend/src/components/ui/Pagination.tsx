import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from './Button';

interface Props {
  /** Starts at 0. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onChange }: Props) {
  if (total <= pageSize) return null;
  const first = page * pageSize + 1;
  const last = Math.min(total, first + pageSize - 1);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between border-t border-line px-4 py-2">
      <p className="text-muted tabular-nums" aria-live="polite">
        {first}–{last} of {total}
      </p>
      <div className="flex gap-1">
        <IconButton icon={ChevronLeft} label="Previous page" disabled={page === 0} onClick={() => onChange(page - 1)} />
        <IconButton icon={ChevronRight} label="Next page" disabled={last >= total} onClick={() => onChange(page + 1)} />
      </div>
    </nav>
  );
}
