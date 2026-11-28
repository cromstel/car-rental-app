import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col" suppressHydrationWarning>
      <div className="flex-1">{children}</div>
    </div>
  );
}