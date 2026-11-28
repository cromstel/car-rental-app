'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

interface StepIndicatorProps {
  steps: { label: string; href?: string }[];
  currentStep: number; // 0-indexed
  className?: string;
}

/**
 * Step indicator for multi-step flows (e.g., MFA setup).
 * Shows step number, label, and connecting line.
 * Accessible: uses aria-current for current step.
 */
export const StepIndicator = ({
  steps,
  currentStep,
  className,
}: StepIndicatorProps) => {
  return (
    <nav className={cn('step-indicator', className)} aria-label="Progress steps">
      <ol className="flex items-center w-full" role="list">
        {steps.map((step, index) => (
          <motion.li
            key={step.label}
            className="step-indicator-step flex-1"
            role="listitem"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-col items-center gap-2">
              <div
                className={cn(
                  'step-indicator-step',
                  index < currentStep && 'completed',
                  index === currentStep && 'active',
                  index > currentStep && 'pending'
                )}
                aria-current={index === currentStep ? 'step' : index < currentStep ? 'step' : undefined}
              >
                {index < currentStep ? '✓' : index + 1}
              </div>
              {index < steps.length - 1 && (
                <motion.div
                  className={cn(
                    'step-indicator-line',
                    index < currentStep && 'bg-route',
                    index >= currentStep && 'bg-border'
                  )}
                  aria-hidden="true"
                  initial={{ width: 0 }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 0.5, delay: index * 0.1 + 0.2, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </div>
            <span
              className={cn(
                'text-xs font-medium mt-2',
                index === currentStep && 'text-foreground',
                index < currentStep && 'text-route',
                index > currentStep && 'text-muted-foreground'
              )}
            >
              {step.label}
            </span>
          </motion.li>
        ))}
      </ol>
    </nav>
  );
};