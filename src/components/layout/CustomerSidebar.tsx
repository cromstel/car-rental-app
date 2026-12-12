'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calendar,
  User,
  Shield,
  Award,
  FileText,
  CreditCard,
  MessageSquare,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';

interface CustomerNavItem {
  href: string;
  label: string;
  icon: typeof Calendar;
}

const CUSTOMER_NAV_ITEMS: CustomerNavItem[] = [
  { href: '/bookings', label: 'Dashboard & Bookings', icon: Calendar },
  { href: '/profile', label: 'Profile & Settings', icon: User },
  { href: '/verify', label: 'KYC Verification', icon: Shield },
  { href: '/loyalty', label: 'Loyalty Rewards', icon: Award },
  { href: '/invoices', label: 'Invoices', icon: FileText },
  { href: '/payment-methods', label: 'Payment Methods', icon: CreditCard },
  { href: '/support', label: 'Support & Chat', icon: MessageSquare },
];

export const CustomerSidebar = () => {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden sticky top-0 z-40">
        <Link href="/bookings" className="flex items-center">
          <LogoFull width={100} />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </Button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm lg:hidden">
          <div className="fixed inset-y-0 left-0 w-80 bg-card border-r border-border p-6 shadow-xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="sticky top-0 bg-card z-10 pb-2 border-b border-border/40 flex items-center justify-between">
                <Link href="/bookings" onClick={() => setMobileOpen(false)}>
                  <LogoFull width={105} />
                </Link>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav className="space-y-1.5">
                {CUSTOMER_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-border pt-4">
              <Link
                href="/"
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-2 font-medium"
              >
                ← Back to public site
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-border bg-card sticky top-0 h-screen p-6 justify-between shrink-0 overflow-y-auto">
        <div className="space-y-8">
          <div className="sticky top-0 bg-card pb-2 z-10">
            <Link href="/bookings" className="flex items-center">
              <LogoFull width={130} />
            </Link>
          </div>
          <nav className="space-y-1.5">
            {CUSTOMER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="border-t border-border pt-4">
          <Link
            href="/"
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-2 font-medium"
          >
            ← Back to public site
          </Link>
        </div>
      </aside>
    </>
  );
};
