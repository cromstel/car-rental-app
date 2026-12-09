import type { ReactNode } from 'react';
import { Providers } from '@/providers';

export const CustomerLayout = ({ children }: { children: ReactNode }) => (
  <Providers>
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <main className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  </Providers>
);

export default CustomerLayout;
