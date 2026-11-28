import type { ReactNode } from 'react';

export const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col" suppressHydrationWarning>
    <div className="flex-1">{children}</div>
  </div>
);

export default AuthLayout;
