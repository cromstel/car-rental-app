'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bot, Send, Loader2, Sparkles, X, Minimize2, Maximize2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

type StaffAiMessage = {
  id: string;
  sender: 'STAFF' | 'AI_AGENT';
  content: string;
  createdAt: string;
};

export function StaffAiAssistantWidget() {
  const [isMounted, setIsMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<StaffAiMessage[]>([
    {
      id: 'welcome',
      sender: 'AI_AGENT',
      content: 'Hello! I am SAM, your CIT Fleet AI Operations Assistant. I can help staff with system operations, vehicle bookings, maintenance workflows, GPS tracking status, and corporate invoicing guidelines. How can I assist you today?',
      createdAt: new Date().toISOString(),
    },
  ]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const mutation = useMutation({
    mutationFn: async (question: string) => {
      const res = await fetch('/api/admin/staff-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to query staff AI assistant');
      }
      return res.json() as Promise<{ reply: string }>;
    },
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          sender: 'AI_AGENT',
          content: data.reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    onError: (err: any) => {
      toast.error(err.message || 'AI Assistant error');
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          sender: 'AI_AGENT',
          content: 'I apologize, but I encountered an error answering your request. Please check your network connection or try again.',
          createdAt: new Date().toISOString(),
        },
      ]);
    },
  });

  const handleSend = () => {
    if (!input.trim() || mutation.isPending) return;
    const userMsg = input.trim();
    setInput('');

    setMessages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        sender: 'STAFF',
        content: userMsg,
        createdAt: new Date().toISOString(),
      },
    ]);

    mutation.mutate(userMsg);
  };

  if (!isMounted) {
    return null;
  }

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(true)}
          className="rounded-none shadow-2xl bg-primary hover:bg-primary/90 text-primary-foreground h-14 px-6 flex items-center gap-3 border border-border/40"
          size="lg"
        >
          <div className="relative">
            <Bot className="w-6 h-6" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-background animate-pulse" />
          </div>
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-foreground/80">CIT Staff AI (SAM)</p>
            <p className="text-sm font-bold">Operations Assistant</p>
          </div>
        </Button>
      </div>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 w-96 sm:w-[420px] bg-card border border-border shadow-2xl rounded-none flex flex-col transition-all duration-300 ${isMinimized ? 'h-16' : 'h-[580px]'}`}>
      {/* Header */}
      <div className="p-4 bg-primary text-primary-foreground flex items-center justify-between border-b border-border/20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white/10 rounded-none flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-sm">Staff AI Assistant (SAM)</h3>
              <Badge variant="success" className="text-[10px] py-0 px-1.5 uppercase font-mono bg-green-600 text-white">Online</Badge>
            </div>
            <p className="text-[11px] text-primary-foreground/80">Assisting staff & system operators</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-primary-foreground hover:bg-white/10 rounded-none"
            onClick={() => setIsMinimized(!isMinimized)}
          >
            {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-primary-foreground hover:bg-white/10 rounded-none"
            onClick={() => setIsOpen(false)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Chat Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'STAFF' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] p-3.5 rounded-none text-sm space-y-1 ${
                    msg.sender === 'STAFF'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card text-foreground border border-border shadow-xs'
                  }`}
                >
                  {msg.sender === 'AI_AGENT' && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
                      <Sparkles className="w-3.5 h-3.5" /> SAM (Operations AI)
                    </div>
                  )}
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  <p
                    className={`text-[10px] text-right mt-1 ${
                      msg.sender === 'STAFF' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                    }`}
                  >
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}

            {mutation.isPending && (
              <div className="flex justify-start">
                <div className="bg-card border border-border p-3.5 text-foreground flex items-center gap-2 text-sm shadow-xs">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>SAM is analyzing system data & drafting response…</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 bg-card border-t border-border flex gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setInput('How do I check vehicle maintenance status?');
              }}
              className="text-xs bg-muted hover:bg-muted/80 text-foreground px-2.5 py-1 whitespace-nowrap transition-colors border border-border"
            >
              🛠️ Maintenance Guide
            </button>
            <button
              type="button"
              onClick={() => {
                setInput('What are the GPS dual-vendor failover rules?');
              }}
              className="text-xs bg-muted hover:bg-muted/80 text-foreground px-2.5 py-1 whitespace-nowrap transition-colors border border-border"
            >
              🛰️ GPS Failover
            </button>
            <button
              type="button"
              onClick={() => {
                setInput('How do I approve corporate invoicing accounts?');
              }}
              className="text-xs bg-muted hover:bg-muted/80 text-foreground px-2.5 py-1 whitespace-nowrap transition-colors border border-border"
            >
              🏢 Corporate Invoices
            </button>
          </div>

          {/* Input Footer */}
          <div className="p-3 bg-card border-t border-border flex gap-2">
            <Input
              id="staff-ai-input"
              placeholder="Ask SAM about operations, fleet, bookings..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              disabled={mutation.isPending}
              className="flex-1 h-10 rounded-none text-sm"
            />
            <Button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || mutation.isPending}
              className="rounded-none h-10 px-4"
            >
              {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
