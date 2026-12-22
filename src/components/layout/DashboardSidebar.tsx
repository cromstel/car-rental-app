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
  Settings,
  Menu,
  X,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Award,
  CreditCard,
  ChevronDown,
  ChevronUp,
  Bell,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';
import { staffAuthClient, customerAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';

export interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: string[];
  subItems?: { href: string; label: string; roles?: string[] }[];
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
      { href: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'Bookings & Operations',
    items: [
      { href: '/admin/bookings', label: 'Bookings Management', icon: Calendar },
      {
        href: '/admin/pos/bookings/new',
        label: 'POS Walk-in Booking',
        icon: PlusCircle,
        roles: [
          'GLOBAL_SUPER_ADMIN',
          'BRANCH_ADMIN',
          'BRANCH_MANAGER',
          'STAFF',
          'CUSTOMER_SUPPORT',
        ],
      },
      { href: '/admin/handover', label: 'Vehicle Handover', icon: KeyRound },
      { href: '/admin/no-shows', label: 'No-shows', icon: UserX },
    ],
  },
  {
    title: 'Fleet & Telematics',
    items: [
      {
        href: '/admin/fleet',
        label: 'Fleet Management',
        icon: Car,
        roles: ['GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER', 'BRANCH_MANAGER', 'STAFF'],
      },
      { href: '/admin/fleet-map', label: 'Fleet Map', icon: MapPin },
      {
        href: '/admin/geofences',
        label: 'Geofences',
        icon: Map,
        roles: ['GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER'],
      },
      { href: '/admin/gps/trips', label: 'Trip History & Telemetry', icon: Compass },
      { href: '/admin/incidents', label: 'Incidents', icon: AlertTriangle },
    ],
  },
  {
    title: 'Finance & Billing',
    items: [
      {
        href: '/admin/pricing',
        label: 'Pricing Configuration',
        icon: DollarSign,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
      },
      {
        href: '/admin/pricing-audit',
        label: 'Audit Trail',
        icon: History,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
      },
      {
        href: '/admin/invoices',
        label: 'Invoices',
        icon: FileText,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
      },
      {
        href: '/admin/corporate-accounts',
        label: 'Corporate Accounts',
        icon: Briefcase,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
      },
      {
        href: '/admin/tax',
        label: 'Tax Configuration',
        icon: Receipt,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
      },
    ],
  },
  {
    title: 'Customers & Support',
    items: [
      { href: '/admin/customers', label: 'Customers Management', icon: Users },
      { href: '/admin/verifications', label: 'Verifications', icon: Shield },
      {
        href: '/admin/support',
        label: 'Support',
        icon: MessageSquare,
        roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'],
      },
      { href: '/admin/staff-chat', label: 'Staff Chat & Support', icon: MessageSquare },
      {
        href: '/admin/testimonials',
        label: 'Testimonials',
        icon: Star,
        roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'],
      },
      {
        href: '/admin/newsletter',
        label: 'Newsletter',
        icon: Mail,
        roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        href: '/admin/users',
        label: 'Staff Management',
        icon: UserCheck,
        roles: ['GLOBAL_SUPER_ADMIN', 'BRANCH_ADMIN', 'BRANCH_MANAGER'],
        subItems: [
          { href: '/admin/users', label: 'All Employees' },
          { href: '/admin/departments', label: 'Department Management' },
        ],
      },
      {
        href: '/admin/branches',
        label: 'Branch Management',
        icon: Building2,
        roles: ['GLOBAL_SUPER_ADMIN', 'BRANCH_ADMIN'],
      },
      {
        href: '/admin/reports',
        label: 'Reports',
        icon: BarChart3,
        roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN', 'EXECUTIVE'],
      },
      {
        href: '/admin/settings',
        label: 'Site Settings',
        icon: Settings,
        roles: ['GLOBAL_SUPER_ADMIN'],
        subItems: [
          { href: '/admin/settings', label: 'General & Branding' },
          {
            href: '/admin/settings/payment-gateway',
            label: 'Payment Gateway',
            roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
          },
          {
            href: '/admin/settings/email-config',
            label: 'Email Configuration',
            roles: ['GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN'],
          },
          {
            href: '/admin/settings/security-mfa',
            label: 'Security & MFA Policies',
            roles: ['GLOBAL_SUPER_ADMIN'],
          },
          {
            href: '/admin/settings/ai-support',
            label: 'AI Support & LLM',
            roles: ['GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT'],
          },
          { href: '/admin/backup', label: 'Backup & Restore', roles: ['GLOBAL_SUPER_ADMIN'] },
        ],
      },
      { href: '/admin/account', label: 'Account Settings', icon: User },
    ],
  },
];

export const CUSTOMER_NAV_SECTIONS: NavSection[] = [
  {
    title: 'Customer Portal',
    items: [
      { href: '/bookings', label: 'Dashboard & Bookings', icon: Calendar },
      { href: '/notifications', label: 'Notifications', icon: Bell },
      { href: '/verify', label: 'KYC Verification', icon: Shield },
      { href: '/loyalty', label: 'Loyalty Rewards', icon: Award },
      { href: '/invoices', label: 'Invoices', icon: FileText },
      { href: '/payment-methods', label: 'Payment Methods', icon: CreditCard },
      { href: '/support', label: 'Support & Chat', icon: MessageSquare },
      { href: '/profile', label: 'Profile & Settings', icon: User },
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

  // WordPress-style collapsible submenu states
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith('/admin/settings') || pathname?.startsWith('/admin/backup')) {
      setSettingsOpen(true);
    }
    if (pathname?.startsWith('/admin/users') || pathname?.startsWith('/admin/departments')) {
      setUsersOpen(true);
    }
  }, [pathname]);

  const isStaff = portal === 'staff';
  const navSections = isStaff ? STAFF_NAV_SECTIONS : CUSTOMER_NAV_SECTIONS;
  const homeHref = isStaff ? '/admin/dashboard' : '/bookings';

  const isActive = (href: string) => {
    if (href === '/admin/settings') {
      return pathname === '/admin/settings';
    }
    if (href === '/admin/users') {
      return pathname === '/admin/users';
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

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

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="flex h-16 items-center justify-between border-b border-border bg-card text-foreground px-4 lg:hidden sticky top-0 z-40">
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
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <LogOut className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm lg:hidden">
          <div className="fixed inset-y-0 left-0 w-72 bg-card text-card-foreground border-r border-border p-4 shadow-xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="sticky top-0 bg-card z-15 pb-3 border-b border-border flex items-center justify-between">
                <Link href={homeHref} onClick={() => setMobileOpen(false)}>
                  <LogoFull width={100} />
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileOpen(false)}
                  className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <div className="space-y-4">
                {navSections.map((section) => {
                  const visibleItems = section.items.filter((item) => {
                    if (!isStaff || !item.roles || !user?.role) return true;
                    return item.roles.includes(user.role);
                  });
                  if (visibleItems.length === 0) return null;

                  return (
                    <div key={section.title} className="space-y-1">
                      {section.title !== 'Customer Portal' && (
                        <h4 className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9fadc7]">
                          {section.title}
                        </h4>
                      )}
                      <nav className="space-y-0.5">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          const active = isActive(item.href);
                          const hasSub = item.subItems && item.subItems.length > 0;
                          const isUsersMenu = item.href === '/admin/users';
                          const isOpenMenu = isUsersMenu ? usersOpen : settingsOpen;
                          const setOpenMenu = isUsersMenu ? setUsersOpen : setSettingsOpen;

                          return (
                            <div key={item.href} className="space-y-0.5">
                              {hasSub ? (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => setOpenMenu(!isOpenMenu)}
                                    className={`flex items-center justify-between rounded px-3 py-2 text-sm font-medium transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary ${
                                      active ||
                                      pathname?.startsWith(item.href) ||
                                      pathname?.startsWith('/admin/departments')
                                        ? 'bg-[#2271b1] text-white font-semibold'
                                        : 'text-[#f0f0f1] hover:bg-[#2c3338] hover:text-[#72aee6]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <Icon className="h-4 w-4 shrink-0" />
                                      <span>{item.label}</span>
                                    </div>
                                    {isOpenMenu ? (
                                      <ChevronUp className="h-4 w-4" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4" />
                                    )}
                                  </button>
                                  {isOpenMenu && (
                                    <div className="pl-6 pt-1 pb-1 space-y-0.5 bg-[#101517] rounded-b my-1 border-l-2 border-[#2271b1] ml-2">
                                      {item.subItems?.map((sub) => {
                                        const subActive = pathname === sub.href;
                                        return (
                                          <Link
                                            key={sub.href}
                                            href={sub.href}
                                            onClick={() => setMobileOpen(false)}
                                            className={`flex items-center gap-2 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                                              subActive
                                                ? 'text-[#72aee6] font-semibold bg-[#2c3338]/50'
                                                : 'text-[#9fadc7] hover:text-white hover:bg-[#2c3338]/30'
                                            }`}
                                          >
                                            <span className="truncate">{sub.label}</span>
                                          </Link>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <Link
                                  href={item.href}
                                  onClick={() => setMobileOpen(false)}
                                  className={`flex items-center gap-3 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                    active
                                      ? 'bg-[#2271b1] text-white font-semibold'
                                      : 'text-[#f0f0f1] hover:bg-[#2c3338] hover:text-[#72aee6]'
                                  }`}
                                >
                                  <Icon className="h-4 w-4 shrink-0" />
                                  <span>{item.label}</span>
                                </Link>
                              )}
                            </div>
                          );
                        })}
                      </nav>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#2c3338] pt-4 mt-4 space-y-2">
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex items-center gap-2 text-sm font-medium text-red-400 hover:text-red-300 py-1.5 px-2 rounded hover:bg-[#2c3338] w-full text-left"
              >
                <LogOut className="h-4 w-4" /> {signingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WordPress-style Light/Theme Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-card text-card-foreground border-r border-border h-screen sticky top-0 shrink-0 justify-between transition-all duration-300 select-none ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {/* Top Header / Logo & Collapse Toggle */}
        <div className="sticky top-0 bg-card z-25 p-3 border-b border-border flex items-center justify-between">
          {!collapsed ? (
            <Link href={homeHref} className="flex items-center overflow-hidden px-1">
              <LogoFull width={110} />
            </Link>
          ) : (
            <Link href={homeHref} className="flex items-center justify-center w-full px-1">
              <LogoFull width={28} />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className={`ml-auto h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-accent ${collapsed ? 'absolute right-2 top-3' : ''}`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar collapse"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Scrollable Navigation Area */}
        <div className={`flex-1 overflow-y-auto py-3 space-y-4 ${collapsed ? 'px-2' : 'px-2'}`}>
          {navSections.map((section) => {
            const visibleItems = section.items.filter((item) => {
              if (!isStaff || !item.roles || !user?.role) return true;
              return item.roles.includes(user.role);
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1">
                {!collapsed && section.title !== 'Customer Portal' && (
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                    {section.title}
                  </div>
                )}
                <nav className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    const hasSub = item.subItems && item.subItems.length > 0;
                    const isUsersMenu = item.href === '/admin/users';
                    const isOpenMenu = isUsersMenu ? usersOpen : settingsOpen;
                    const setOpenMenu = isUsersMenu ? setUsersOpen : setSettingsOpen;

                    return (
                      <div
                        key={item.href}
                        className="relative group"
                        onMouseEnter={() => hasSub && collapsed && setOpenMenu(true)}
                      >
                        {hasSub ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => !collapsed && setOpenMenu(!isOpenMenu)}
                              className={`flex items-center justify-between rounded px-3 py-2 text-xs font-medium transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary ${
                                collapsed ? 'justify-center px-2 py-2.5' : ''
                              } ${
                                active ||
                                pathname?.startsWith(item.href) ||
                                pathname?.startsWith('/admin/departments')
                                  ? 'bg-primary text-primary-foreground font-semibold'
                                  : 'text-card-foreground hover:bg-accent hover:text-accent-foreground'
                              }`}
                              title={collapsed ? item.label : undefined}
                            >
                              <div className="flex items-center gap-3">
                                <Icon className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                                {!collapsed && <span className="truncate">{item.label}</span>}
                              </div>
                              {!collapsed &&
                                (isOpenMenu ? (
                                  <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                ))}
                            </button>

                            {/* Expanded Submenu (WordPress style dropdown, closed by default unless toggled or active path) */}
                            {isOpenMenu && !collapsed && (
                              <div className="bg-muted/50 my-0.5 rounded py-1 space-y-0.5 border-l-2 border-primary ml-3 pl-2">
                                {item.subItems?.map((sub) => {
                                  const subActive = pathname === sub.href;
                                  return (
                                    <Link
                                      key={sub.href}
                                      href={sub.href}
                                      className={`flex items-center gap-2 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                        subActive
                                          ? 'text-primary font-semibold bg-accent/60'
                                          : 'text-muted-foreground hover:text-foreground hover:bg-accent/30'
                                      }`}
                                    >
                                      <span className="truncate">{sub.label}</span>
                                    </Link>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ) : (
                          <Link
                            key={item.href}
                            href={item.href}
                            title={collapsed ? item.label : undefined}
                            className={`flex items-center gap-3 rounded px-3 py-2 text-xs font-medium transition-colors ${
                              collapsed ? 'justify-center px-2 py-2.5' : ''
                            } ${
                              active
                                ? 'bg-primary text-primary-foreground font-semibold'
                                : 'text-card-foreground hover:bg-accent hover:text-accent-foreground'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>

        {/* Sticky Footer / WordPress Collapse & Actions Area */}
        <div
          className={`sticky bottom-0 bg-card z-20 p-3 border-t border-border space-y-1.5 ${collapsed ? 'px-2' : ''}`}
        >
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title={collapsed ? 'Sign out' : undefined}
            className={`flex items-center gap-2.5 rounded px-2.5 py-1.5 text-xs font-medium text-red-500 hover:bg-accent hover:text-red-600 transition-colors w-full text-left ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && (
              <span className="truncate">{signingOut ? 'Signing out...' : 'Sign out'}</span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};
