import type { ReactNode } from 'react';
import { Providers } from '@/providers';

export default function AdminAuthLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="flex min-h-screen flex-col" suppressHydrationWarning>
        <div className="flex-1">{children}</div>
      </div>
    </Providers>
  );
}
