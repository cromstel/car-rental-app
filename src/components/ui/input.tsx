import * as React from 'react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export const Input = ({
  className,
  type,
  id,
  name,
  ...props
}: ComponentProps<'input'> & { id?: string; name?: string }) => {
  const generatedId = React.useId();
  const inputId = id || (name ? `input-${name}` : generatedId);
  return (
    <input
      type={type}
      id={inputId}
      name={name}
      data-slot="input"
      className={cn(
        'flex h-9 w-full min-w-0 rounded-none border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors outline-none',
        'file:border-0 file:bg-transparent file:text-sm file:font-medium',
        'placeholder:text-muted-foreground',
        'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  );
};
