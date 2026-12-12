'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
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
  ChevronLeft,
  ChevronRight,
  Award,
  CreditCard,
} from 'lucide-react';
import { useState } from 'react';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';
import { staffAuthClient, customerAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';

export interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: string[]; // If specified, item is visible for staff matching these roles
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const STAFF_NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Bookings & Operations',
    items: [
      { href: '/admin/bookings', label: 'Bookings Management', icon: Calendar },
      { href: '/admin/pos/bookings/new', label: 'POS Walk-in Booking', icon: PlusCircle, roles: ['GLOBAL_SUPER_ADMIN', 'BRANCH_ADMIN', 'BRANCH_MANAGER', 'STAFF', 'CUSTOMER_SUPPORT'] },
      { href: '/admin/handover', label: 'Vehicle Handover', icon: KeyRound },
      { href: '/admin/no-shows', label: 'No-shows', icon: UserX },
    ],
  },
  {
    title: 'Fleet & Telematics',
    items: [
      { href: '/admin/fleet', label: 'Fleet Management', icon: Car, roles: ['GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER', 'BRANCH_MANAGER', 'STAFF'] },
      { href: '/admin/fleet/types', label: 'Vehicle Types', icon: Tag, roles: ['GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER'] },
      { href: '/admin/fleet-map', label: 'Fleet Map', icon: MapPin },
      { href: '/admin/geofences', label: 'Geofences', icon: Map, roles: ['GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER'] },
      { href: '/admin/gps/trips', label: 'Trip History & Telemetry', icon: Compass },
      { href: '/admin/incidents', label: 'Incidents', icon: AlertTriangle },
    ],
  },
  {
    title: 'Finance & Billing',
    items: [
      { href: '/admin/pricing', label: 'Pricing', icon: DollarSign, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'] },
      { href: '/admin/pricing-audit', label: 'Audit Trail', icon: History, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'] },
      { href: '/admin/invoices', label: 'Invoices', icon: FileText, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'] },
      { href: '/admin/corporate-accounts', label: 'Corporate Accounts', icon: Briefcase, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'] },
      { href: '/admin/tax', label: 'Tax', icon: Receipt, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'] },
    ],
  },
  {
    title: 'Customers & Support',
    items: [
      { href: '/admin/customers', label: 'Customers Management', icon: Users },
      { href: '/admin/verifications', label: 'Verifications', icon: Shield },
      { href: '/admin/support', label: 'Support', icon: MessageSquare, roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'] },
      { href: '/admin/staff-chat', label: 'Staff Chat & Support', icon: MessageSquare },
      { href: '/admin/testimonials', label: 'Testimonials', icon: Star, roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'] },
      { href: '/admin/newsletter', label: 'Newsletter', icon: Mail, roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { href: '/admin/users', label: 'Staff Management', icon: UserCheck, roles: ['GLOBAL_SUPER_ADMIN', 'BRANCH_ADMIN', 'BRANCH_MANAGER'] },
      { href: '/admin/branches', label: 'Branches', icon: Building2, roles: ['GLOBAL_SUPER_ADMIN', 'BRANCH_ADMIN'] },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3, roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN', 'EXECUTIVE'] },
      { href: '/admin/backup', label: 'Backups', icon: Database, roles: ['GLOBAL_SUPER_ADMIN'] },
      { href: '/admin/settings', label: 'Site Settings', icon: Settings, roles: ['GLOBAL_SUPER_ADMIN'] },
    ],
  },
];

export const CUSTOMER_NAV_SECTIONS: NavSection[] = [
  {
    title: 'Customer Portal',
    items: [
      { href: '/bookings', label: 'Dashboard & Bookings', icon: Calendar },
      { href: '/profile', label: 'Profile & Settings', icon: User },
      { href: '/verify', label: 'KYC Verification', icon: Shield },
      { href: '/loyalty', label: 'Loyalty Rewards', icon: Award },
      { href: '/invoices', label: 'Invoices', icon: FileText },
      { href: '/payment-methods', label: 'Payment Methods', icon: CreditCard },
      { href: '/support', label: 'Support & Chat', icon: MessageSquare },
    ],
  },
];

interface DashboardSidebarProps {
  portal: 'staff' | 'customer';
  user?: {
    fullName?: string;
    name?: string;
    role?: string;
    email?: string;
  };
}

export const DashboardSidebar = ({ portal, user }: DashboardSidebarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isStaff = portal === 'staff';
  const navSections = isStaff ? STAFF_NAV_SECTIONS : CUSTOMER_NAV_SECTIONS;
  const homeHref = isStaff ? '/admin/dashboard' : '/bookings';

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (isStaff) {
        await staffAuthClient.signOut({});
        toast.success('Signed out successfully');
        router.push('/admin/auth/login');
      } else {
        await customerAuthClient.signOut({});
        toast.success('Signed out successfully');
        router.push('/auth/login');
      }
      router.refresh();
    } catch {
      toast.error('Failed to sign out');
      setSigningOut(false);
    }
  };

  const displayName = user?.fullName || user?.name || (isStaff ? 'Staff User' : 'Customer');
  const displayRoleOrEmail = isStaff
    ? user?.role?.replaceAll('_', ' ') || 'Admin'
    : user?.email || 'Customer Account';

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden sticky top-0 z-40">
        <Link href={homeHref} className="flex items-center">
          <LogoFull width={95} />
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
            aria-label="Toggle navigation menu"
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
                <Link href={homeHref} onClick={() => setMobileOpen(false)}>
                  <LogoFull width={100} />
                </Link>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <div className="space-y-6">
                {navSections.map((section) => {
                  const visibleItems = section.items.filter((item) => {
                    if (!isStaff || !item.roles || !user?.role) return true;
                    return item.roles.includes(user.role);
                  });
                  if (visibleItems.length === 0) return null;

                  return (
                    <div key={section.title} className="space-y-1.5">
                      {section.title !== 'Customer Portal' && (
                        <h4 className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
                          {section.title}
                        </h4>
                      )}
                      <nav className="space-y-1">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          const active = isActive(item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMobileOpen(false)}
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
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-4 mt-6 space-y-3">
              <Link
                href={isStaff ? '/admin/account' : '/profile'}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground py-1.5"
              >
                <User className="h-4 w-4" /> {isStaff ? 'Account & 2FA Settings' : 'Profile & Settings'}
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
                  Powered by <span className="text-foreground font-semibold">CIT Car Rental Service</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-border bg-card h-screen sticky top-0 shrink-0 justify-between transition-all duration-300 ${
          collapsed ? 'w-20' : 'w-72'
        }`}
      >
        {/* Sticky Header / Logo & Collapse Button */}
        <div className="sticky top-0 bg-card z-25 p-3 pb-2 border-b border-border/40 flex items-center justify-between">
          {!collapsed && (
            <Link href={homeHref} className="flex items-center overflow-hidden">
              <LogoFull width={105} />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="ml-auto h-8 w-8 text-muted-foreground hover:text-foreground"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar collapse"
          >
            {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </Button>
        </div>

        {/* Scrollable Navigation Area */}
        <div className={`flex-1 overflow-y-auto p-4 pt-4 space-y-6 ${collapsed ? 'px-2' : 'pr-2'}`}>
          {navSections.map((section) => {
            const visibleItems = section.items.filter((item) => {
              if (!isStaff || !item.roles || !user?.role) return true;
              return item.roles.includes(user.role);
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1.5">
                {!collapsed && section.title !== 'Customer Portal' && (
                  <h4 className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
                    {section.title}
                  </h4>
                )}
                <nav className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          collapsed ? 'justify-center px-2' : ''
                        } ${
                          active
                            ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>

        {/* Sticky Footer / Actions Area */}
        <div className={`sticky bottom-0 bg-card z-20 p-4 pt-4 border-t border-border space-y-2 ${collapsed ? 'px-2' : ''}`}>
          <Link
            href={isStaff ? '/admin/account' : '/profile'}
            title={collapsed ? (isStaff ? 'Account Settings' : 'Profile & Settings') : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <User className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{isStaff ? 'Account Settings' : 'Profile & Settings'}</span>}
          </Link>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            title={collapsed ? (signingOut ? 'Signing out...' : 'Sign out') : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors w-full text-left ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>}
          </button>
          {!collapsed && (
            <div className="flex items-center justify-between pt-2 px-1 border-t border-border/50">
              <Link
                href="/"
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Public Site
              </Link>
              <span className="text-[10px] text-muted-foreground font-medium">
                CIT Group
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
