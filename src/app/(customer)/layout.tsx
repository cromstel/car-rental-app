import type { ReactNode } from 'react';
import { Providers } from '@/providers';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { CustomerHeader } from '@/components/layout/CustomerHeader';

export const CustomerLayout = ({ children }: { children: ReactNode }) => {
  return (
    <Providers>
      <div className="flex min-h-screen bg-background">
        <DashboardSidebar portal="customer" />
        <div className="flex-1 flex flex-col min-w-0">
          <CustomerHeader />
          <main className="flex-1 p-8 overflow-y-auto">{children}</main>
        </div>
      </div>
    </Providers>
  );
};

export default CustomerLayout;
