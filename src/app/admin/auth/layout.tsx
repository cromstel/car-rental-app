import type { ReactNode } from 'react';
import { Providers } from '@/providers';

export const AdminAuthLayout = ({ children }: { children: ReactNode }) => (
  <Providers>
    <div className="flex min-h-screen flex-col" suppressHydrationWarning>
      <div className="flex-1">{children}</div>
    </div>
  </Providers>
);

export default AdminAuthLayout;
