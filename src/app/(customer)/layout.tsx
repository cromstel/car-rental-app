import type { ReactNode } from 'react';
import { Providers } from '@/providers';
import { CustomerSidebar } from '@/components/layout/CustomerSidebar';

export const CustomerLayout = ({ children }: { children: ReactNode }) => (
  <Providers>
    <div className="flex min-h-screen flex-col lg:flex-row bg-background text-foreground">
      <CustomerSidebar />
      <div className="flex flex-1 flex-col min-w-0">{children}</div>
    </div>
  </Providers>
);

export default CustomerLayout;
