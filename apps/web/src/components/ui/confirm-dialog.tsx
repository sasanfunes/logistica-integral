'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { SubmitButton } from '@/components/ui/submit-button';

/**
 * Confirmation before an action that is hard to undo. Native <dialog>: focus trap,
 * Escape closes, background inert. The confirm button submits `action` with `fields`.
 * `trigger` replaces the default button's look (e.g. an icon button in a table row).
 */
export function ConfirmDialog({
  triggerLabel,
  trigger,
  title,
  description,
  confirmLabel,
  pendingLabel,
  action,
  fields,
  destructive = false,
  triggerIcon,
}: {
  triggerLabel: string;
  /** Icon before the label of the default trigger button. */
  triggerIcon?: React.ReactNode;
  /** Plain button with its own content and classes instead of the default Button. */
  trigger?: { content: React.ReactNode; className: string; ariaLabel: string; title?: string };
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  destructive?: boolean;
}): React.JSX.Element {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const open = (): void => ref.current?.showModal();
  return (
    <>
      {trigger ? (
        <button
          type="button"
          onClick={open}
          className={trigger.className}
          aria-label={trigger.ariaLabel}
          title={trigger.title}
        >
          {trigger.content}
        </button>
      ) : (
        <Button type="button" variant={destructive ? 'danger' : 'outline'} onClick={open}>
          {triggerIcon}
          {triggerLabel}
        </Button>
      )}
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="m-auto w-[min(92vw,440px)] border-t-[3px] border-t-li-blue bg-white p-0 text-left whitespace-normal text-li-deep backdrop:bg-li-deep/60"
      >
        <form action={action} className="grid gap-4 p-6">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-li-muted">{description}</p>
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="text" onClick={() => ref.current?.close()}>
              Cancelar
            </Button>
            <SubmitButton
              variant={destructive ? 'destructive' : 'secondary'}
              pendingLabel={pendingLabel}
            >
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
