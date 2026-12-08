import * as React from 'react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export const Textarea = ({
  className,
  id,
  name,
  ...props
}: ComponentProps<'textarea'> & { id?: string; name?: string }) => {
  const generatedId = React.useId();
  const textareaId = id || (name ? `textarea-${name}` : generatedId);
  return (
    <textarea
      id={textareaId}
      name={name}
      data-slot="textarea"
      className={cn(
        'flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none transition-colors',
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
