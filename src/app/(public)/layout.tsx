import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { Providers } from '@/providers';

export const PublicLayout = ({ children }: { children: React.ReactNode }) => (
  <Providers>
    <Header />
    <div className="flex-1">{children}</div>
    <Footer />
    <ScrollToTop />
  </Providers>
);

export default PublicLayout;
