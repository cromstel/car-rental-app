import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Not authorized' };

function UnauthorizedPage() {
  return <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
    <h1 className="font-display mb-2 text-2xl font-semibold text-foreground">Not authorized</h1>
    <p className="text-sm text-muted-foreground">
      Your account doesn&apos;t have access to this page. If you think this is wrong, check with an
      Administrator (GUIDE.md §1).
    </p>
  </main>
}

export default UnauthorizedPage;
