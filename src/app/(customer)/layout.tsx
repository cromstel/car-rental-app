import type { ReactNode } from 'react';
import { Providers } from '@/providers';

export const CustomerLayout = ({ children }: { children: ReactNode }) => (
  <Providers>
    <div className="flex min-h-screen flex-col">{children}</div>
  </Providers>
);

export default CustomerLayout;
