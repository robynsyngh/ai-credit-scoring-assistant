import type { KeyboardEvent, WheelEvent } from 'react';
import type { FieldPath, FieldValues, UseFormRegister } from 'react-hook-form';

export interface SafeNumberInputOptions {
  /** Block decimal point (integer fields). */
  integer?: boolean;
}

/** Block invalid number keys; validation errors come from Zod on blur/submit. */
export function bindSafeNumberInput<T extends FieldValues>(
  register: UseFormRegister<T>,
  name: FieldPath<T>,
  opts: SafeNumberInputOptions = {},
) {
  const reg = register(name, { valueAsNumber: true });

  return {
    ...reg,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (['-', '+', 'e', 'E'].includes(e.key)) {
        e.preventDefault();
        return;
      }
      if (opts.integer && e.key === '.') {
        e.preventDefault();
      }
    },
    onWheel: (e: WheelEvent<HTMLInputElement>) => {
      e.currentTarget.blur();
    },
  };
}
