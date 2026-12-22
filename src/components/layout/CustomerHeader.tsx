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
  Sun,
  Moon,
  Globe,
  Check,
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
import { customerAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useTranslation } from '@/context/LanguageContext';

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English (UK / Global)' },
  { code: 'fr', label: 'Français (West Africa)' },
  { code: 'es', label: 'Español' },
  { code: 'sv', label: 'Svenska' },
  { code: 'da', label: 'Dansk' },
];

export const CustomerHeader = () => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sessionResult = customerAuthClient.useSession() as {
    data?: { user?: { name?: string; email?: string; image?: string } };
  };
  const user = sessionResult?.data?.user;
  const { theme, toggleTheme, mounted } = useTheme();
  const { language, setLanguage } = useTranslation();

  const [notifications, setNotifications] = useState([
    {
      id: '1',
      title: 'Booking Confirmed',
      desc: 'Your Toyota Land Cruiser rental is confirmed for tomorrow.',
      time: '2h ago',
      unread: true,
    },
    {
      id: '2',
      title: 'KYC Verified',
      desc: 'Your identity verification was successfully approved.',
      time: '1d ago',
      unread: false,
    },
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

  const renderThemeIcon = () => {
    if (!mounted) {
      return <span className="h-5 w-5" />;
    }
    return theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />;
  };

  return (
    <header className="hidden lg:flex h-16 items-center justify-between border-b border-border bg-card px-6 sticky top-0 z-30 shadow-xs">
      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex items-center relative w-72 lg:w-96">
        <Search className="absolute left-3 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          placeholder="Search bookings, vehicles..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-9 text-sm rounded-md bg-muted/50 border-border focus:bg-background"
        />
      </form>

      {/* Right Actions: Theme, Language, Notifications & Customer Profile Dropdown */}
      <div className="flex items-center gap-3">
        {/* Theme Toggler */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="rounded-full h-9 w-9 text-muted-foreground hover:text-foreground"
          aria-label="Toggle theme"
        >
          {renderThemeIcon()}
        </Button>

        {/* Language Selector Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full h-9 w-9 text-muted-foreground hover:text-foreground"
              aria-label="Select language"
            >
              <Globe className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 p-1">
            <DropdownMenuLabel className="text-xs font-semibold px-2 py-1 text-muted-foreground uppercase">
              Select Language
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {LANGUAGE_OPTIONS.map((lang) => (
              <DropdownMenuItem
                key={lang.code}
                onClick={() => setLanguage(lang.code as 'en' | 'fr' | 'es' | 'sv' | 'da')}
                className="flex items-center justify-between cursor-pointer text-xs py-2 px-2"
              >
                <span>{lang.label}</span>
                {language === lang.code && <Check className="h-3.5 w-3.5 text-primary" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notification Bell */}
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
                  type="button"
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

        {/* Customer Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex items-center gap-2 px-2 py-1.5 rounded-full hover:bg-muted"
              aria-label="Customer profile menu"
            >
              <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                {user?.name ? user.name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-sm font-medium leading-none truncate max-w-[130px]">
                  {user?.name ?? 'My Account'}
                </span>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">
                  CUSTOMER
                </span>
              </div>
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
      </div>
    </header>
  );
};
