'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Calendar,
  User,
  Award,
  FileText,
  CreditCard,
  Shield,
  MessageSquare,
  Search,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Bell,
} from 'lucide-react';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@radix-ui/react-popover';
import { customerAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';

const CUSTOMER_NAV_ITEMS = [
  { href: '/bookings', label: 'Bookings', icon: Calendar },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/verify', label: 'Verification', icon: Shield },
  { href: '/loyalty', label: 'Loyalty', icon: Award },
  { href: '/invoices', label: 'Invoices', icon: FileText },
  { href: '/payment-methods', label: 'Payment Methods', icon: CreditCard },
  { href: '/support', label: 'Support', icon: MessageSquare },
];

export const CustomerHeader = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sessionResult = customerAuthClient.useSession() as {
    data?: { user?: { name?: string; email?: string; image?: string } };
  };
  const user = sessionResult?.data?.user;

  const [notifications, setNotifications] = useState([
    { id: '1', title: 'Booking Confirmed', desc: 'Your Toyota Land Cruiser rental is confirmed for tomorrow.', time: '2h ago', unread: true },
    { id: '2', title: 'KYC Verified', desc: 'Your identity verification was successfully approved.', time: '1d ago', unread: false },
  ]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllAsRead = () => {
    setNotifications(notifications.map((n) => ({ ...n, unread: false })));
    toast.success('All notifications marked as read');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleSignOut = async () => {
    try {
      await customerAuthClient.signOut({});
      toast.success('Signed out successfully');
      router.push('/auth/login');
      router.refresh();
    } catch {
      toast.error('Failed to sign out');
    }
  };

  const isActive = (href: string) => pathname === href;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo and Brand */}
        <div className="flex items-center gap-8">
          <Link href="/bookings" className="flex items-center">
            <LogoFull width={130} />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center space-x-1">
            {CUSTOMER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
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

        {/* Search Bar, Notifications, & User Profile Dropdown */}
        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="hidden md:flex items-center relative w-56 lg:w-72">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search bookings, vehicles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-sm rounded-md bg-muted/50 border-border focus:bg-background"
            />
          </form>

          {/* Notification Bell Dropdown / Popover */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative rounded-full h-9 w-9 text-muted-foreground hover:text-foreground"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-2">
              <div className="flex items-center justify-between px-2 py-1.5 border-b border-border">
                <p className="font-semibold text-sm">Notifications</p>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="py-2 space-y-1.5 max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No notifications</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-md text-xs space-y-1 transition-colors ${
                        n.unread ? 'bg-muted/70 font-medium' : 'hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{n.title}</span>
                        <span className="text-[10px] text-muted-foreground">{n.time}</span>
                      </div>
                      <p className="text-muted-foreground">{n.desc}</p>
                    </div>
                  ))
                )}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="flex items-center gap-2 px-2 py-1.5 rounded-full hover:bg-muted"
                aria-label="User profile menu"
              >
                <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                  {user?.name ? user.name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                </div>
                <span className="hidden sm:inline-block text-sm font-medium truncate max-w-[120px]">
                  {user?.name ?? 'My Account'}
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user?.name ?? 'Customer'}</p>
                  <p className="text-xs leading-none text-muted-foreground truncate">
                    {user?.email ?? 'customer@example.com'}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer flex items-center gap-2">
                  <User className="h-4 w-4" /> Profile & Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/bookings" className="cursor-pointer flex items-center gap-2">
                  <Calendar className="h-4 w-4" /> My Bookings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/support" className="cursor-pointer flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" /> Support & AI Help
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                className="cursor-pointer text-destructive focus:text-destructive flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Mobile Menu Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle mobile menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-border bg-card p-4 space-y-3">
          <form onSubmit={handleSearch} className="flex md:hidden items-center relative w-full mb-3">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search bookings, vehicles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-sm w-full rounded-md bg-muted/50"
            />
          </form>
          <nav className="space-y-1">
            {CUSTOMER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-border pt-3 flex justify-between items-center text-xs text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              ← Back to public site
            </Link>
            <button onClick={handleSignOut} className="text-destructive font-medium hover:underline">
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
