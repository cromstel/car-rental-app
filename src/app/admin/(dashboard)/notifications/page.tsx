'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Bell,
  CheckCheck,
  Trash2,
  Mail,
  ShieldAlert,
  Calendar,
  CreditCard,
  Sparkles,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: 'BOOKING' | 'PAYMENT' | 'SECURITY' | 'SYSTEM';
  read: boolean;
  createdAt: string;
};

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: '1',
    title: 'New Booking Confirmed',
    message:
      'Booking #CIT-2026-8841 has been successfully paid and confirmed for Accra Airport branch.',
    type: 'BOOKING',
    read: false,
    createdAt: '10 minutes ago',
  },
  {
    id: '2',
    title: 'Payment Received',
    message: 'Paystack payment of GHS 1,450.00 confirmed for rental reservation #CIT-2026-8839.',
    type: 'PAYMENT',
    read: false,
    createdAt: '1 hour ago',
  },
  {
    id: '3',
    title: 'Geofence Breach Alert',
    message:
      'Vehicle Toyota Land Cruiser (GH-2201-24) crossed operational boundary near Tamale zone.',
    type: 'SECURITY',
    read: true,
    createdAt: '3 hours ago',
  },
  {
    id: '4',
    title: 'System Security Update',
    message: 'MFA compliance policies updated successfully across all staff accounts.',
    type: 'SYSTEM',
    read: true,
    createdAt: '1 day ago',
  },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const handleMarkAllRead = () => {
    setNotifications(notifications.map((n) => ({ ...n, read: true })));
    toast.success('All notifications marked as read');
  };

  const handleToggleRead = (id: string, currentRead: boolean) => {
    setNotifications(notifications.map((n) => (n.id === id ? { ...n, read: !currentRead } : n)));
    toast.success(currentRead ? 'Marked as unread' : 'Marked as read');
  };

  const handleDelete = (id: string) => {
    setNotifications(notifications.filter((n) => n.id !== id));
    toast.success('Notification dismissed');
  };

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'BOOKING':
        return <Calendar className="w-4 h-4 text-blue-600" />;
      case 'PAYMENT':
        return <CreditCard className="w-4 h-4 text-green-600" />;
      case 'SECURITY':
        return <ShieldAlert className="w-4 h-4 text-red-600" />;
      default:
        return <Sparkles className="w-4 h-4 text-purple-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Notifications Center</h1>
          <p className="text-sm text-muted-foreground">
            Stay updated with real-time alerts, bookings, payments, and security notices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            className="rounded-none text-xs"
          >
            <CheckCheck className="w-3.5 h-3.5 mr-1.5" /> Mark All as Read
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-border bg-muted/20">
            <Bell className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No notifications</p>
            <p className="text-xs text-muted-foreground mt-1">
              You are all caught up with your alerts.
            </p>
          </div>
        ) : (
          notifications.map((item) => (
            <div
              key={item.id}
              className={`p-4 border transition-colors flex items-start justify-between gap-4 ${
                item.read ? 'bg-card border-border/60' : 'bg-primary/5 border-primary/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 bg-background border border-border mt-0.5 rounded-none shadow-xs">
                  {getIcon(item.type)}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    {!item.read && (
                      <Badge
                        variant="default"
                        className="text-[10px] py-0 px-1.5 rounded-none uppercase font-mono"
                      >
                        New
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground ml-2">{item.createdAt}</span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.message}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 p-0 rounded-none">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-none">
                    <DropdownMenuItem onClick={() => handleToggleRead(item.id, item.read)}>
                      {item.read ? 'Mark as Unread' : 'Mark as Read'}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete Alert
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
