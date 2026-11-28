import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { Providers } from '@/providers';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <Header />
      <div className="flex-1">{children}</div>
      <Footer />
      <ScrollToTop />
    </Providers>
  );
}