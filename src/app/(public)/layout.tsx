import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { FloatingSocialWidget } from '@/components/layout/FloatingSocialWidget';
import { Providers } from '@/providers';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return <Providers>
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:rounded-md focus:shadow-lg focus:border focus:border-border"
    >
      Skip to main content
    </a>
    <Header />
    <div id="main-content" className="flex-1 focus:outline-none" tabIndex={-1}>
      {children}
    </div>
    <Footer />
    <ScrollToTop />
    <FloatingSocialWidget />
  </Providers>
}

export default PublicLayout;
