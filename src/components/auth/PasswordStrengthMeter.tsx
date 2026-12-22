'use client';

import React from 'react';

interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password }) => {
  const getStrengthScore = (pwd: string) => {
    if (!pwd) return 0;
    let score = 0;
    if (pwd.length >= 12) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[a-z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
    return score;
  };

  const score = getStrengthScore(password);

  const getLabel = (s: number) => {
    if (s === 0) return '';
    if (s <= 2) return 'Weak';
    if (s <= 4) return 'Moderate';
    return 'Strong';
  };

  const getColor = (s: number) => {
    if (s <= 2) return 'bg-destructive';
    if (s <= 4) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const criteria = [
    { label: 'At least 12 characters', met: password.length >= 12 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'Lowercase letter', met: /[a-z]/.test(password) },
    { label: 'Number', met: /[0-9]/.test(password) },
    { label: 'Special character', met: /[^A-Za-z0-9]/.test(password) },
  ];

  if (!password) return null;

  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-muted-foreground">Password Strength:</span>
        <span
          className={
            score <= 2
              ? 'text-destructive font-bold'
              : score <= 4
                ? 'text-amber-500 font-bold'
                : 'text-emerald-500 font-bold'
          }
        >
          {getLabel(score)}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5 h-1.5 w-full bg-muted rounded-full overflow-hidden">
        {[1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className={`h-full transition-all duration-300 ${
              index <= score ? getColor(score) : 'bg-transparent'
            }`}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 text-[11px] text-muted-foreground">
        {criteria.map((item) => (
          <li
            key={item.label}
            className={`flex items-center gap-1.5 ${item.met ? 'text-emerald-600 font-medium' : ''}`}
          >
            <span>{item.met ? '✓' : '•'}</span>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
