import clsx from 'clsx';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button, IconButton } from './Button';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** A drawer fills the right side of the screen. */
  drawer?: boolean;
  footer?: ReactNode;
}

/** Built on <dialog>, so the browser keeps the focus inside and closes it with Escape. */
export function Dialog({ title, onClose, children, drawer = false, footer }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={clsx(
        'border border-line bg-surface',
        drawer
          ? 'mr-0 h-dvh max-h-none w-full max-w-xl border-y-0 border-r-0'
          : 'max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg rounded-lg'
      )}
    >
      <div className={clsx('flex flex-col', drawer ? 'h-full' : 'max-h-[85dvh]')}>
        <header className="flex items-center justify-between gap-3 border-b border-line py-3 pr-3 pl-5">
          <h2 id={titleId} className="min-w-0 text-base font-semibold break-words">
            {title}
          </h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  children: ReactNode;
  action: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, children, action, busy, onConfirm, onClose }: ConfirmProps) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <p className="break-words text-muted">{children}</p>
    </Dialog>
  );
}
