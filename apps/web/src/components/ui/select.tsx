import { ChevronDown } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { fieldBase } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectGroup {
  label: string;
  options: readonly SelectOption[];
}

/**
 * Native select (best on phones and with screen readers) with the design-system look.
 * `placeholder` adds an empty first option ("Selecciona…").
 */
export function Select({
  options = [],
  groups = [],
  placeholder,
  className,
  ...props
}: React.ComponentProps<'select'> & {
  options?: readonly SelectOption[];
  /** Options grouped under a heading (<optgroup>). */
  groups?: readonly SelectGroup[];
  placeholder?: string;
}): React.JSX.Element {
  return (
    <div className={cn('relative', className)}>
      <select
        data-slot="select"
        className={cn(fieldBase, 'h-11 appearance-none pr-10 lg:h-9')}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Icon
        icon={ChevronDown}
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-li-blue"
      />
    </div>
  );
}
