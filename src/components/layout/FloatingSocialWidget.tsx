'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageSquare, Send, X, ChevronUp, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type SiteSettings = {
  facebookUrl: string;
  instagramUrl: string;
  whatsappNumber: string;
  whatsappMessage: string;
  supportPhone: string;
  supportEmail: string;
};

const DEFAULT_SETTINGS: SiteSettings = {
  facebookUrl: 'https://facebook.com/citcarrentals',
  instagramUrl: 'https://instagram.com/citcarrentals',
  whatsappNumber: '+233302000000',
  whatsappMessage: 'Hello CIT Car Rentals, I would like to inquire about renting a vehicle.',
  supportPhone: '+233 (0) 30 200 0000',
  supportEmail: 'support@citcarrentals.com',
};

const FacebookIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const InstagramIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.95 0 1.44-.645 1.44-1.44s-.645-1.44-1.44-1.44z" />
  </svg>
);

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.124-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
  </svg>
);

export const FloatingSocialWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'menu' | 'chat'>('menu');
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<
    Array<{ id: string; sender: 'CUSTOMER' | 'AI_AGENT'; content: string }>
  >([
    {
      id: '1',
      sender: 'AI_AGENT',
      content: 'Hello! Welcome to CIT Car Rentals support. How can I assist you today?',
    },
  ]);
  const [isSending, setIsSending] = useState(false);

  const { data: settings = DEFAULT_SETTINGS } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) return DEFAULT_SETTINGS;
        const data = await res.json();
        return data.settings || DEFAULT_SETTINGS;
      } catch {
        return DEFAULT_SETTINGS;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isSending) return;
    const userText = chatInput.trim();
    setChatInput('');
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), sender: 'CUSTOMER', content: userText },
    ]);
    setIsSending(true);

    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: userText }),
      });
      if (!res.ok) throw new Error('Failed to send message');
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'AI_AGENT',
          content:
            data.reply || 'Thanks for reaching out! A support agent will assist you shortly.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'AI_AGENT',
          content: 'We received your message! You can also reach us via WhatsApp or phone support.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const whatsappUrl = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(settings.whatsappMessage)}`;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Expanded Widget Popup */}
      {isOpen && (
        <div className="mb-4 w-80 sm:w-96 bg-card rounded-2xl shadow-2xl border border-border/80 overflow-hidden flex flex-col transition-all animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="bg-ink text-cloud px-4 py-3 flex items-center justify-between border-b border-border/40">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-gold text-ink flex items-center justify-center font-bold text-xs">
                CIT
              </div>
              <div>
                <h3 className="font-display font-semibold text-xs text-white">
                  CIT Support & Social
                </h3>
                <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
                  • 24/7
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-gray-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close widget"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation / Mode Switcher */}
          <div className="flex border-b border-border/60 bg-muted/30 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'menu'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Quick Channels
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'chat'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              AI Support Chat
            </button>
          </div>

          {/* Content Area */}
          {activeTab === 'menu' ? (
            <div className="p-3 space-y-2 bg-background">
              {/* WhatsApp */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/60 hover:bg-emerald-100/80 text-emerald-900 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <WhatsAppIcon className="w-4 h-4 fill-current" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-xs">WhatsApp Chat</p>
                  <p className="text-[11px] text-emerald-700 truncate">{settings.whatsappNumber}</p>
                </div>
              </a>

              {/* AI Support Chat shortcut */}
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-primary/5 border border-primary/20 hover:bg-primary/10 text-foreground transition-colors group text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-xs">AI Support Agent</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Get instant answers to bookings
                  </p>
                </div>
              </button>

              {/* Facebook */}
              <a
                href={settings.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-blue-50 border border-blue-200/60 hover:bg-blue-100/80 text-blue-900 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <FacebookIcon className="w-4 h-4 fill-current" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-xs">Facebook Page</p>
                  <p className="text-[11px] text-blue-700 truncate">{settings.facebookUrl}</p>
                </div>
              </a>

              {/* Instagram */}
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-pink-50 border border-pink-200/60 hover:bg-pink-100/80 text-pink-900 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <InstagramIcon className="w-4 h-4 fill-current" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-xs">Instagram</p>
                  <p className="text-[11px] text-pink-700 truncate">{settings.instagramUrl}</p>
                </div>
              </a>

              {/* Direct Call / Email */}
              <div className="pt-2 border-t border-border/60 text-[11px] text-muted-foreground space-y-1">
                <div className="flex justify-between">
                  <span>Support Line:</span>
                  <a
                    href={`tel:${settings.supportPhone}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {settings.supportPhone}
                  </a>
                </div>
                <div className="flex justify-between">
                  <span>Email:</span>
                  <a
                    href={`mailto:${settings.supportEmail}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {settings.supportEmail}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-72 bg-background">
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'CUSTOMER' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                        msg.sender === 'CUSTOMER'
                          ? 'bg-primary text-primary-foreground rounded-br-none'
                          : 'bg-muted text-foreground rounded-bl-none'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {isSending && (
                  <div className="flex justify-start">
                    <div className="bg-muted px-3 py-2 rounded-xl text-xs text-muted-foreground animate-pulse">
                      AI agent is typing...
                    </div>
                  </div>
                )}
              </div>

              <div className="p-2.5 border-t border-border/60 bg-muted/20 flex gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Ask a question..."
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSendMessage}
                  disabled={!chatInput.trim() || isSending}
                  className="h-8 px-3"
                >
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="group relative flex items-center justify-center w-14 h-14 rounded-full bg-gold text-ink shadow-xl hover:bg-gold/90 transition-all hover:scale-110 focus:outline-none focus:ring-4 focus:ring-gold/40"
        aria-label="Open support and social channels"
      >
        <span className="absolute -top-1 -right-1 flex h-4 w-4">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-background" />
        </span>
        {isOpen ? (
          <ChevronUp className="w-6 h-6 rotate-180 transition-transform" />
        ) : (
          <MessageSquare className="w-6 h-6 transition-transform group-hover:scale-110" />
        )}
      </button>
    </div>
  );
};
