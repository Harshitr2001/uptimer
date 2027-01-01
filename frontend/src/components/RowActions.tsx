'use client';

import { Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { withToast } from '@/lib/withToast';
import { Button, ButtonLink } from './ui/Button';
import { ConfirmDialog } from './ui/Dialog';
import { Menu, type MenuItem } from './ui/Menu';

interface Props {
  name: string;
  editHref: string;
  /** What gets lost, shown before deleting. */
  deleteWarning: string;
  onDelete: () => Promise<unknown>;
  onDeleted?: () => void;
  /** Leave both out when there is nothing to pause. */
  active?: boolean;
  onToggle?: () => Promise<unknown>;
  extraItems?: MenuItem[];
  layout?: 'menu' | 'buttons';
}

/** Pause, edit and delete for one row or page. */
export function RowActions({
  name,
  editHref,
  deleteWarning,
  onDelete,
  onDeleted,
  active = false,
  onToggle,
  extraItems = [],
  layout = 'menu'
}: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    const worked = await withToast(action, success);
    setBusy(false);
    return worked;
  };

  const toggle = async () => {
    if (onToggle) await run(onToggle, active ? `${name} is paused.` : `${name} is running.`);
  };

  const remove = async () => {
    const deleted = await run(onDelete, `${name} was deleted.`);
    setConfirming(false);
    if (deleted) onDeleted?.();
  };

  const toggleLook = active ? { label: 'Pause', icon: Pause } : { label: 'Resume', icon: Play };

  return (
    <>
      {layout === 'menu' ? (
        <Menu
          label={`Actions for ${name}`}
          items={[
            ...extraItems,
            ...(onToggle ? [{ ...toggleLook, onSelect: () => void toggle() }] : []),
            { label: 'Edit', icon: Pencil, onSelect: () => router.push(editHref) },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setConfirming(true) }
          ]}
        />
      ) : (
        <>
          {onToggle && (
            <Button icon={toggleLook.icon} loading={busy && !confirming} onClick={() => void toggle()}>
              {toggleLook.label}
            </Button>
          )}
          <ButtonLink href={editHref} icon={Pencil}>
            Edit
          </ButtonLink>
          <Button icon={Trash2} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </>
      )}
      {confirming && (
        <ConfirmDialog
          title={`Delete ${name}?`}
          action="Delete"
          busy={busy}
          onConfirm={() => void remove()}
          onClose={() => setConfirming(false)}
        >
          {deleteWarning}
        </ConfirmDialog>
      )}
    </>
  );
}
