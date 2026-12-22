'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Search, Bell, LogOut, User, Sun, Moon, Globe, Check } from 'lucide-react';
import { useState } from 'react';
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
import { staffAuthClient } from '@/lib/auth/client';
import { toast } from 'sonner';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import { useTranslation } from '@/context/LanguageContext';

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English (UK / Global)' },
  { code: 'fr', label: 'Français (West Africa)' },
  { code: 'es', label: 'Español' },
  { code: 'sv', label: 'Svenska' },
  { code: 'da', label: 'Dansk' },
];

export const AdminHeader = ({
  staff,
}: {
  staff: { fullName: string; role: string; email: string };
}) => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const { theme, toggleTheme, mounted } = useTheme();
  const { language, setLanguage } = useTranslation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/admin/bookings?q=${encodeURIComponent(searchQuery.trim())}`);
  };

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
          placeholder="Search bookings, customers, fleet..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-9 text-sm rounded-md bg-muted/50 border-border focus:bg-background"
        />
      </form>

      {/* Right Actions: Theme, Language, Notifications & Staff Profile */}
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
                onClick={() => setLanguage(lang.code as any)}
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
              <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-2">
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-border">
              <p className="font-semibold text-sm">System Notifications</p>
              <span className="text-xs text-primary font-medium">New</span>
            </div>
            <div className="py-2 space-y-1.5 max-h-72 overflow-y-auto">
              <div className="p-2.5 rounded-md text-xs space-y-1 bg-muted/70 font-medium">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">New Geofence Alert</span>
                  <span className="text-[10px] text-muted-foreground">10m ago</span>
                </div>
                <p className="text-muted-foreground">
                  Vehicle GH-4277 crossed boundary at Accra North.
                </p>
              </div>
              <div className="p-2.5 rounded-md text-xs space-y-1 hover:bg-muted/40">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">KYC Pending Review</span>
                  <span className="text-[10px] text-muted-foreground">1h ago</span>
                </div>
                <p className="text-muted-foreground">
                  New customer verification submitted for review.
                </p>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Staff Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex items-center gap-2 px-2 py-1.5 rounded-full hover:bg-muted"
              aria-label="Staff profile menu"
            >
              <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                {staff?.fullName ? (
                  staff.fullName.charAt(0).toUpperCase()
                ) : (
                  <User className="h-4 w-4" />
                )}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-sm font-medium leading-none truncate max-w-[130px]">
                  {staff?.fullName ?? 'Staff'}
                </span>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">
                  {staff?.role ? staff.role.replaceAll('_', ' ') : 'Admin'}
                </span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{staff?.fullName}</p>
                <p className="text-xs leading-none text-muted-foreground truncate">
                  {staff?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin/account" className="cursor-pointer flex items-center gap-2">
                <User className="h-4 w-4" /> Account & 2FA Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleSignOut}
              disabled={signingOut}
              className="cursor-pointer text-destructive focus:text-destructive flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" /> {signingOut ? 'Signing out...' : 'Sign out'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
