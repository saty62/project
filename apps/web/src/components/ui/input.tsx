// Adapted from shadcn/ui's New York v4 Input. See LICENSE.md.
import type { ComponentProps } from 'react';

export function Input({ className = '', type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={`h-14 w-full min-w-0 rounded-xl border bg-transparent py-1 text-base
        transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-60
        ${className}`}
      {...props}
    />
  );
}
