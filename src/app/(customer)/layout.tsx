import type { ReactNode } from 'react';
import { Providers } from '@/providers';

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="flex min-h-screen flex-col">{children}</div>
    </Providers>
  );
}