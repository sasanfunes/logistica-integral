'use client';

import type * as React from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';

/** Form submit button that shows progress and blocks double submits. */
export function SubmitButton({
  children,
  pendingLabel,
  ...props
}: React.ComponentProps<typeof Button> & { pendingLabel: string }): React.JSX.Element {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" aria-disabled={pending} disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
