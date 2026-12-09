'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Calendar,
  Users,
  Shield,
  UserCheck,
  BarChart3,
  Building2,
  Car,
  Tag,
  MapPin,
  Map,
  Compass,
  DollarSign,
  History,
  FileText,
  Briefcase,
  KeyRound,
  UserX,
  AlertTriangle,
  MessageSquare,
  Star,
  Mail,
  Receipt,
  Database,
  Settings,
  Menu,
  X,
  User,
  LogOut,
} from 'lucide-react';
import { useState } from 'react';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';
import { staffAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';

const ADMIN_NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/bookings', label: 'Bookings', icon: Calendar },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/verifications', label: 'Verifications', icon: Shield },
  { href: '/admin/users', label: 'Staff', icon: UserCheck },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/branches', label: 'Branches', icon: Building2 },
  { href: '/admin/fleet', label: 'Fleet', icon: Car },
  { href: '/admin/fleet/types', label: 'Vehicle Types', icon: Tag },
  { href: '/admin/fleet-map', label: 'Fleet Map', icon: MapPin },
  { href: '/admin/geofences', label: 'Geofences', icon: Map },
  { href: '/admin/gps/trips', label: 'Trip History', icon: Compass },
  { href: '/admin/pricing', label: 'Pricing', icon: DollarSign },
  { href: '/admin/pricing-audit', label: 'Audit Trail', icon: History },
  { href: '/admin/invoices', label: 'Invoices', icon: FileText },
  { href: '/admin/corporate-accounts', label: 'Corporate Accounts', icon: Briefcase },
  { href: '/admin/handover', label: 'Handover', icon: KeyRound },
  { href: '/admin/no-shows', label: 'No-shows', icon: UserX },
  { href: '/admin/incidents', label: 'Incidents', icon: AlertTriangle },
  { href: '/admin/support', label: 'Support', icon: MessageSquare },
  { href: '/admin/testimonials', label: 'Testimonials', icon: Star },
  { href: '/admin/newsletter', label: 'Newsletter', icon: Mail },
  { href: '/admin/tax', label: 'Tax', icon: Receipt },
  { href: '/admin/backup', label: 'Backups', icon: Database },
  { href: '/admin/settings', label: 'Site Settings', icon: Settings },
];

export const AdminSidebar = ({
  staff,
}: {
  staff: { fullName: string; role: string; email: string };
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await staffAuthClient.signOut({});
      toast.success('Signed out successfully');
      router.push('/admin/auth/login');
      router.refresh();
    } catch {
      toast.error('Failed to sign out');
      setSigningOut(false);
    }
  };

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden sticky top-0 z-40">
        <Link href="/admin/dashboard" className="flex items-center">
          <LogoFull width={110} />
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-5 w-5 text-destructive" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle admin menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm lg:hidden">
          <div className="fixed inset-y-0 left-0 w-80 bg-card border-r border-border p-6 shadow-xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="sticky top-0 bg-card z-15 pb-2 border-b border-border/40 flex items-center justify-between">
                <Link href="/admin/dashboard" onClick={() => setMobileOpen(false)}>
                  <LogoFull width={120} />
                </Link>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <nav className="space-y-1">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground font-semibold'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-border pt-4 mt-6 space-y-3">
              <Link
                href="/admin/account"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground py-1.5"
              >
                <User className="h-4 w-4" /> Account & 2FA Settings
              </Link>
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex items-center gap-2 text-sm font-medium text-destructive hover:underline py-1.5 w-full text-left"
              >
                <LogOut className="h-4 w-4" /> {signingOut ? 'Signing out...' : 'Sign out'}
              </button>
              <Link
                href="/"
                className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground py-1"
              >
                ← Back to public site
              </Link>
              <div className="pt-2 border-t border-border/50 text-center">
                <p className="text-[11px] text-muted-foreground font-medium">
                  Powered by <span className="text-foreground font-semibold">CIT Car Rentals Africa</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex w-72 flex-col border-r border-border bg-card h-screen sticky top-0 shrink-0 justify-between">
        {/* Sticky Header / Logo Area */}
        <div className="sticky top-0 bg-card z-20 p-6 pb-4 border-b border-border/40">
          <Link href="/admin/dashboard" className="flex items-center">
            <LogoFull width={130} />
          </Link>
        </div>

        {/* Scrollable Navigation Area */}
        <div className="flex-1 overflow-y-auto p-6 pt-4 space-y-1 pr-2">
          <nav className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sticky Footer / Actions Area */}
        <div className="sticky bottom-0 bg-card z-20 p-6 pt-4 border-t border-border space-y-2">
          <Link
            href="/admin/account"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <User className="h-4 w-4" /> Account Settings
          </Link>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors w-full text-left"
          >
            <LogOut className="h-4 w-4" /> {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
          <div className="flex items-center justify-between pt-2 px-1 border-t border-border/50">
            <Link
              href="/"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Public Site
            </Link>
            <span className="text-[10px] text-muted-foreground font-medium">
              Powered by <span className="text-foreground">CIT Group</span>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
