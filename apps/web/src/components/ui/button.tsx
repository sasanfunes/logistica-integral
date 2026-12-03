import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/utils';

// Design system: yellow = the main action; blue = secondary; 2 px radius; 44 px touch target
// on phones and tablets, 36 px on desktop (mouse).
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-[2px] border border-transparent text-[13px] font-bold transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        primary:
          'border-li-yellow bg-li-yellow text-li-deep hover:border-li-yellow-hover hover:bg-li-yellow-hover',
        secondary: 'bg-li-blue text-white hover:bg-li-deep',
        outline: 'border-li-blue bg-transparent text-li-blue hover:bg-li-mist',
        text: 'bg-transparent text-li-blue hover:bg-li-fog',
        destructive: 'bg-li-danger text-white hover:bg-li-danger-fg',
        /** Opens a destructive confirmation: quiet here, solid red only on the final confirm. */
        danger: 'border-li-danger bg-transparent text-li-danger hover:bg-li-danger-bg',
        'on-dark': 'border-white/40 bg-transparent text-white hover:border-white',
      },
      size: {
        default: 'min-h-11 px-[18px] lg:min-h-9 lg:px-3.5',
        sm: 'min-h-9 px-3 text-xs lg:min-h-8',
        icon: 'size-11 lg:size-9',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }): React.JSX.Element {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
