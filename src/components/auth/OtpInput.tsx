'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { cn } from '@/lib/utils';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  length?: number;
  'aria-label'?: string;
}

/**
 * 6-cell OTP input with auto-advance, paste handling, and keyboard navigation.
 * Each cell is a separate input for accessibility and clarity.
 */
export const OtpInput = ({
  value,
  onChange,
  disabled = false,
  autoFocus = false,
  length = 6,
  'aria-label': ariaLabel = 'One-time passcode',
}: OtpInputProps) => {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  // Focus first input on mount if autoFocus
  useEffect(() => {
    if (autoFocus && inputsRef.current[0]) {
      inputsRef.current[0]?.focus();
      setFocusedIndex(0);
    }
  }, [autoFocus]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
      const { key } = e;

      if (key === 'Backspace' && !value[index] && index > 0) {
        e.preventDefault();
        inputsRef.current[index - 1]?.focus();
        setFocusedIndex(index - 1);
      } else if (key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        inputsRef.current[index - 1]?.focus();
        setFocusedIndex(index - 1);
      } else if (key === 'ArrowRight' && index < length - 1) {
        e.preventDefault();
        inputsRef.current[index + 1]?.focus();
        setFocusedIndex(index + 1);
      } else if (key === 'Home') {
        e.preventDefault();
        inputsRef.current[0]?.focus();
        setFocusedIndex(0);
      } else if (key === 'End') {
        e.preventDefault();
        inputsRef.current[length - 1]?.focus();
        setFocusedIndex(length - 1);
      }
    },
    [value, length]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
      const { value: char } = e.target;
      const sanitized = char.replace(/\D/g, '').slice(0, 1);

      const newValue = value.split('');
      newValue[index] = sanitized;
      const joined = newValue.join('');
      onChange(joined);

      // Auto-advance
      if (sanitized && index < length - 1) {
        inputsRef.current[index + 1]?.focus();
        setFocusedIndex(index + 1);
      } else if (!sanitized && index > 0) {
        // If cleared, don't auto-move back — let user navigate
        setFocusedIndex(index);
      }
    },
    [value, onChange, length]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
      const chars = pasted.split('').padEnd(length, '');
      const joined = chars.join('');
      onChange(joined);

      // Focus the next empty cell or last cell
      const nextIndex = pasted.length < length ? pasted.length : length - 1;
      inputsRef.current[nextIndex]?.focus();
      setFocusedIndex(nextIndex);
    },
    [onChange, length]
  );

  const handleFocus = useCallback((index: number) => {
    setFocusedIndex(index);
  }, []);

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-3"
      role="group"
      aria-label={ariaLabel}
      onPaste={handlePaste}
    >
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (inputsRef.current[i] = el)}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={value[i] ?? ''}
          onChange={(e) => handleChange(e, i)}
          onKeyDown={(e) => handleKeyDown(e, i)}
          onFocus={() => handleFocus(i)}
          disabled={disabled}
          autoComplete="one-time-code"
          aria-label={`Digit ${i + 1} of ${length}`}
          className={cn(
            'otp-cell',
            focusedIndex === i && 'border-gold ring-2 ring-gold/20'
          )}
        />
      ))}
    </div>
  );
};