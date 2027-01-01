import { useState } from 'react';

const PAGE_SIZE = 10;

/** Search and pages for a list that is already in the browser. */
export function usePagedSearch<T>(items: T[], search: (items: T[], query: string) => T[]) {
  const [query, setQueryValue] = useState('');
  const [page, setPage] = useState(0);

  const found = search(items, query);
  // The list can get shorter while a later page is open.
  const current = Math.min(page, Math.max(0, Math.ceil(found.length / PAGE_SIZE) - 1));

  return {
    query,
    setQuery: (value: string) => {
      setQueryValue(value);
      setPage(0);
    },
    visible: found.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE),
    pagination: { page: current, pageSize: PAGE_SIZE, total: found.length, onChange: setPage }
  };
}
