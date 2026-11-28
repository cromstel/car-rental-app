'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  length?: number;
  'aria-label'?: string;
  error?: boolean;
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
  error = false,
}: OtpInputProps) => {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [completed, setCompleted] = useState(false);

  // Track completion (derived state, no effect needed)
  const isComplete = value.length === length && value.split('').every((c) => /\d/.test(c));
  if (isComplete !== completed) {
    setCompleted(isComplete);
  }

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
    [value, length],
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
    [value, onChange, length],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
      const chars = Array.from({ length }, (_, i) => pasted[i] ?? '');
      const joined = chars.join('');
      onChange(joined);

      // Focus the next empty cell or last cell
      const nextIndex = pasted.length < length ? pasted.length : length - 1;
      inputsRef.current[nextIndex]?.focus();
      setFocusedIndex(nextIndex);
    },
    [onChange, length],
  );

  const handleFocus = useCallback((index: number) => {
    setFocusedIndex(index);
  }, []);

  const getCellStyle = (index: number) => {
    const isFilled = value[index] && /\d/.test(value[index]);
    const isFocused = focusedIndex === index;
    const isError = error && !completed && value.length > 0;

    if (isFocused && !disabled) return 'focused';
    if (isError) return 'error';
    if (isFilled) return 'filled';
    return 'empty';
  };

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-3"
      role="group"
      aria-label={ariaLabel}
      onPaste={handlePaste}
      data-completed={completed}
      data-error={error}
    >
      {Array.from({ length }, (_, index) => index).map((index) => (
        <motion.div
          key={index}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: index * 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <input
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={value[index] ?? ''}
            onChange={(e) => handleChange(e, index)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            onFocus={() => handleFocus(index)}
            disabled={disabled}
            autoComplete="one-time-code"
            aria-label={`Digit ${index + 1} of ${length}`}
            className={cn(
              'otp-cell',
              getCellStyle(index) === 'focused' &&
                'border-gold ring-2 ring-gold/20 shadow-[0_0_0_3px_rgb(232_163_61_/_0.15)]',
              getCellStyle(index) === 'filled' && 'border-gold bg-gold/5',
              getCellStyle(index) === 'error' && 'border-signal bg-signal/5 animate-shake',
              disabled && 'opacity-50 cursor-not-allowed',
            )}
          />
          <AnimatePresence mode="wait">
            {getCellStyle(index) === 'filled' && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-gold"
              />
            )}
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
};

// Add shake animation
if (typeof window !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
      20%, 40%, 60%, 80% { transform: translateX(4px); }
    }
    .animate-shake {
      animation: shake 0.5s ease-in-out;
    }
  `;
  document.head.appendChild(style);
}
