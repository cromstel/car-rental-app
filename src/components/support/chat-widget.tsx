'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { AlertCircle, Send, Loader2, UserCheck, Bot } from 'lucide-react';

type Message = {
  id: string;
  sender: 'CUSTOMER' | 'AI_AGENT' | 'STAFF';
  content: string;
  createdAt: string;
};

type ConversationResponse = {
  conversationId: string;
  reply: string;
  escalated: boolean;
};

type ConversationDetail = {
  conversationId: string;
  status: string;
  messages: Message[];
  /** Set once a staff member has taken the thread over — the server is
   * the only source of this, so it is read, never assumed locally. */
  takenOver?: boolean;
  assignedStaffId?: string | null;
};

export const ChatWidget = ({
  conversationId: initialConversationId,
}: {
  conversationId?: string;
}) => {
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState(initialConversationId ?? '');
  const [input, setInput] = useState('');

  // Fetch conversation history if we have a conversationId
  const { data: conversationData, isLoading: isLoadingConversation } = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: async () => {
      if (!conversationId) return null;
      const res = await fetch(`/api/support/conversations/${conversationId}`);
      if (!res.ok) throw new Error('Failed to fetch conversation');
      return res.json() as Promise<ConversationDetail>;
    },
    enabled: !!conversationId,
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          conversationId: conversationId || undefined,
        }),
      });
      if (!res.ok) throw new Error('Failed to send message');
      return res.json() as Promise<ConversationResponse>;
    },
    onSuccess: (data) => {
      // Set conversation ID on first message
      if (!conversationId) {
        setConversationId(data.conversationId);
      }

      setInput('');
      queryClient.invalidateQueries({ queryKey: ['conversation', data.conversationId] });
    },
  });

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessageMutation.mutate(input.trim());
  };

  const displayMessages = conversationData?.messages ?? [];
  const takenOver = conversationData?.takenOver === true;

  return (
    <div className="flex flex-col h-full bg-white rounded-lg border border-gray-200">
      {/* Header */}
      <div className="border-b border-gray-200 p-4 bg-gray-50">
        <h2 className="font-semibold text-gray-900">Customer Support</h2>
        <p className="text-sm text-gray-600">
          {takenOver ? 'Handled by a CIT staff member' : 'AI-powered support agent'}
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Conversations are recorded for quality and security. See our{' '}
          <a href="/privacy" className="underline hover:text-gray-700">
            privacy policy
          </a>
          .
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* AI Greeting / Introduction on empty / new conversation */}
        {(!conversationId || displayMessages.length === 0) && (
          <div className="flex justify-start">
            <Card className="max-w-md px-4 py-3 bg-primary/10 border border-primary/20 text-foreground shadow-xs">
              <div className="flex items-center gap-2 mb-1.5 text-primary">
                <Bot className="h-4 w-4" />
                <p className="text-xs font-semibold uppercase tracking-wider">CIT AI Assistant</p>
              </div>
              <p className="text-sm">
                Hello! 👋 I am your 24/7 AI support assistant for CIT Car Rentals across Ghana. How
                can I help you with your booking, vehicle rental, pricing, or verification today?
              </p>
            </Card>
          </div>
        )}

        {isLoadingConversation && <Loader2 className="animate-spin text-gray-400 mx-auto" />}

        {displayMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'CUSTOMER' ? 'justify-end' : 'justify-start'}`}
          >
            <Card
              className={`max-w-xs sm:max-w-md px-4 py-2 ${
                msg.sender === 'CUSTOMER' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-900'
              }`}
            >
              {msg.sender === 'STAFF' && (
                <p className="mb-1 text-xs font-semibold text-green-700">CIT staff</p>
              )}
              {msg.sender === 'AI_AGENT' && (
                <div className="flex items-center gap-1.5 mb-1 text-xs font-semibold text-primary">
                  <Bot className="h-3.5 w-3.5" />
                  <span>CIT AI Assistant</span>
                </div>
              )}
              <p className="text-sm">{msg.content}</p>
              <p
                className={`text-xs mt-1 ${msg.sender === 'CUSTOMER' ? 'text-blue-100' : 'text-gray-500'}`}
              >
                {new Date(msg.createdAt).toLocaleTimeString()}
              </p>
            </Card>
          </div>
        ))}

        {/* Human-handoff notice */}
        {takenOver && (
          <div className="flex gap-2 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-800">
            <UserCheck className="flex-shrink-0 w-4 h-4 mt-0.5" />
            <div>
              <p className="font-semibold">You are talking to a staff member</p>
              <p>A CIT staff member has taken over this conversation and will reply here.</p>
            </div>
          </div>
        )}

        {/* Escalation warning */}
        {conversationData?.status === 'ESCALATED' && !takenOver && (
          <div className="flex gap-2 p-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-800">
            <AlertCircle className="flex-shrink-0 w-4 h-4 mt-0.5" />
            <div>
              <p className="font-semibold">Escalated to human support</p>
              <p>A support agent will respond shortly.</p>
            </div>
          </div>
        )}

        {sendMessageMutation.isPending && (
          <div className="flex justify-start">
            <div className="bg-gray-100 px-4 py-2 rounded text-sm text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4 bg-gray-50">
        {sendMessageMutation.isError && (
          <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-800">
            Failed to send message. Please try again.
          </div>
        )}
        <div className="flex gap-2">
          <Input
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            disabled={sendMessageMutation.isPending}
            maxLength={2000}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sendMessageMutation.isPending}
            size="sm"
            aria-label="Send message"
          >
            {sendMessageMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-2">{input.length} / 2000</p>
      </div>
    </div>
  );
};
