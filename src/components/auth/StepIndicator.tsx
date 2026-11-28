'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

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
          <li key={step.label} className="step-indicator-step flex-1" role="listitem">
            {index < currentStep ? (
              // Completed step
              <span
                className={cn(
                  'step-indicator-step completed',
                  step.href && 'cursor-pointer hover:opacity-80'
                )}
                aria-current={index === currentStep ? 'step' : undefined}
              >
                <span className="sr-only">{step.label} — completed</span>
              </span>
            ) : index === currentStep ? (
              // Current step
              <span
                className={cn('step-indicator-step active')}
                aria-current="step"
              >
                <span className="sr-only">{step.label} — current</span>
              </span>
            ) : (
              // Upcoming step
              <span
                className={cn('step-indicator-step')}
                aria-disabled="true"
              >
                <span className="sr-only">{step.label} — pending</span>
              </span>
            )}
            {index < steps.length - 1 && (
              <div
                className={cn(
                  'step-indicator-line',
                  index < currentStep && 'bg-route',
                  index >= currentStep && 'bg-border'
                )}
                aria-hidden="true"
              />
            )}
            <span className="sr-only">{step.label}</span>
          </li>
        ))}
      </ol>
      {/* Visible labels below on mobile, beside on desktop */}
      <div className="hidden sm:flex justify-between text-xs text-muted-foreground mt-2 px-2">
        {steps.map((step, index) => (
          <span
            key={step.label}
            className={cn(
              'flex-1 text-center',
              index === currentStep && 'font-medium text-foreground',
              index < currentStep && 'text-route'
            )}
          >
            {step.label}
          </span>
        ))}
      </div>
    </nav>
  );
};