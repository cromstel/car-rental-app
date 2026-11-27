'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import {
  MessageSquare,
  AlertCircle,
  Send,
  Loader2,
  Plus,
  X,
  CheckCircle,
  XCircle,
  Sparkles,
  Users,
} from 'lucide-react';

type Message = {
  id: string;
  sender: 'CUSTOMER' | 'AI_AGENT' | 'STAFF';
  content: string;
  createdAt: string;
};

type Conversation = {
  id: string;
  status: 'OPEN' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessage: Message | null;
};

type ConversationResponse = {
  conversationId: string;
  reply: string;
  escalated: boolean;
};

const STATUS_LABELS: Record<Conversation['status'], string> = {
  OPEN: 'Active',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

const STATUS_COLORS: Record<Conversation['status'], string> = {
  OPEN: 'bg-green-100 text-green-800',
  ESCALATED: 'bg-amber-100 text-amber-800',
  RESOLVED: 'bg-blue-100 text-blue-800',
  CLOSED: 'bg-gray-100 text-gray-700',
};

const SENDER_LABELS: Record<Message['sender'], string> = {
  CUSTOMER: 'You',
  AI_AGENT: 'AI Agent',
  STAFF: 'Support',
};

const SENDER_COLORS: Record<Message['sender'], string> = {
  CUSTOMER: 'bg-blue-600 text-white',
  AI_AGENT: 'bg-gray-100 text-gray-900',
  STAFF: 'bg-green-50 text-green-900 border-green-100',
};

const QUICK_ACTIONS = [
  { label: 'Cancellation policy', query: 'What is the cancellation policy?' },
  { label: 'Booking changes', query: 'How do I modify my booking?' },
  { label: 'Verification help', query: 'I need help with verification' },
  { label: 'Payment methods', query: 'What payment methods do you accept?' },
];

const MOBILE_BREAKPOINT = 1024;

const SupportChat = () => {
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [showSidebar, setShowSidebar] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch all conversations for the sidebar
  const { data: conversationsData, isLoading: isLoadingConversations } = useQuery({
    queryKey: ['support-conversations'],
    queryFn: async () => {
      const res = await fetch('/api/support/conversations');
      if (!res.ok) throw new Error('Failed to fetch conversations');
      return res.json() as Promise<{ conversations: Conversation[]; total: number }>;
    },
  });

  // Fetch conversation history if we have a conversationId
  const { data: conversationData, isLoading: isLoadingConversation } = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: async () => {
      if (!conversationId) return null;
      const res = await fetch(`/api/support/conversations/${conversationId}`);
      if (!res.ok) throw new Error('Failed to fetch conversation');
      return res.json() as Promise<{ messages: Message[]; status: string }>;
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
      if (!conversationId) {
        setConversationId(data.conversationId);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-customer`,
          sender: 'CUSTOMER',
          content: input,
          createdAt: new Date().toISOString(),
        },
        {
          id: `${Date.now() + 1}-agent`,
          sender: 'AI_AGENT',
          content: data.reply,
          createdAt: new Date().toISOString(),
        },
      ]);

      setInput('');
      queryClient.invalidateQueries({ queryKey: ['support-conversations'] });
    },
  });

  // Start new conversation
  const startNewConversation = () => {
    setConversationId('');
    setMessages([]);
    if (isMobile) setShowSidebar(false);
  };

  // Load a conversation
  const loadConversation = (id: string) => {
    setConversationId(id);
    setMessages([]);
    if (isMobile) setShowSidebar(false);
  };

  // Prefer locally-appended messages once the user has sent any
  const displayMessages = messages.length > 0 ? messages : (conversationData?.messages ?? []);

  const currentStatus = conversationData?.status || (conversationId ? 'OPEN' : '');

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessageMutation.mutate(input);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-white">
      {/* Mobile Header */}
      {isMobile && (
        <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white sticky top-0 z-10">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowSidebar(!showSidebar)}
            className="h-10 w-10"
            aria-label={showSidebar ? 'Close sidebar' : 'Open conversations'}
          >
            {showSidebar ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
          </Button>
          <div className="flex-1 text-center">
            <h1 className="font-semibold text-gray-900">Support</h1>
            <p className="text-xs text-gray-500">AI-powered support agent</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={startNewConversation}
            className="h-10 w-10"
            aria-label="New conversation"
          >
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Conversation History */}
        {(isMobile && showSidebar) ||
          (!isMobile && (
            <aside className="w-72 lg:w-80 flex flex-col border-r border-gray-200 bg-gray-50 hidden lg:flex">
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <h2 className="font-semibold text-gray-900">Conversations</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={startNewConversation}
                  className="h-8 w-8"
                  aria-label="New conversation"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {isLoadingConversations && (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="animate-spin h-6 w-6 text-gray-400" />
                  </div>
                )}
                {!isLoadingConversations && conversationsData?.conversations.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <MessageSquare className="h-12 w-12 mx-auto text-gray-300 mb-2" />
                    <p className="text-sm">No conversations yet</p>
                    <p className="text-xs mt-1">Start a new chat to get help</p>
                  </div>
                )}
                {!isLoadingConversations &&
                conversationsData?.conversations &&
                conversationsData.conversations.length > 0
                  ? conversationsData.conversations.map((conv) => (
                      <Button
                        key={conv.id}
                        variant={conversationId === conv.id ? 'default' : 'ghost'}
                        className="w-full justify-start text-left gap-3 h-auto py-3 px-3 rounded-lg"
                        onClick={() => loadConversation(conv.id)}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[conv.status]}`}
                            >
                              {STATUS_LABELS[conv.status]}
                            </span>
                          </div>
                          {conv.lastMessage && (
                            <p className="text-sm text-gray-600 truncate">
                              {SENDER_LABELS[conv.lastMessage.sender]}: {conv.lastMessage.content}
                            </p>
                          )}
                          <p className="text-xs text-gray-400 mt-1">
                            {new Date(conv.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </Button>
                    ))
                  : null}
              </div>

              <div className="p-3 border-t border-gray-200">
                <Button variant="outline" className="w-full" onClick={startNewConversation}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Conversation
                </Button>
              </div>
            </aside>
          ))}

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {!isMobile && (
            <div className="border-b border-gray-200 p-4 bg-white">
              <h1 className="font-semibold text-gray-900">Customer Support</h1>
              <p className="text-sm text-gray-600">AI-powered support agent</p>
            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {isLoadingConversation && (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="animate-spin h-8 w-8 text-gray-400" />
                </div>
              )}

              {!conversationId && messages.length === 0 && !isLoadingConversation && (
                <div className="flex flex-col items-center justify-center h-[300px] text-center px-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-600 mb-4">
                    <Sparkles className="h-8 w-8" />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">How can we help?</h3>
                  <p className="text-gray-600 mb-6 max-w-sm">
                    Our AI agent can answer questions about bookings, payments, verification, and
                    more. For urgent issues, you&apos;ll be connected to a human agent.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 w-full max-w-sm">
                    {QUICK_ACTIONS.map((action) => (
                      <Button
                        key={action.label}
                        variant="outline"
                        size="sm"
                        className="w-full sm:w-auto"
                        onClick={() => {
                          setInput(action.query);
                          handleSend();
                        }}
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {displayMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'CUSTOMER' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`flex max-w-[80%] ${msg.sender === 'CUSTOMER' ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {msg.sender !== 'CUSTOMER' && (
                      <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-blue-50 text-blue-600 mr-2">
                        {msg.sender === 'AI_AGENT' ? (
                          <Sparkles className="h-4 w-4" />
                        ) : (
                          <Users className="h-4 w-4" />
                        )}
                      </div>
                    )}
                    <Card
                      className={`max-w-xs px-4 py-3 ${SENDER_COLORS[msg.sender]} ${
                        msg.sender === 'STAFF' ? 'border' : ''
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      <p
                        className={`text-xs mt-1 ${msg.sender === 'CUSTOMER' ? 'text-blue-100' : 'text-gray-500'}`}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </Card>
                    {msg.sender === 'CUSTOMER' && (
                      <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-blue-50 text-blue-600 ml-2">
                        <CheckCircle className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {currentStatus === 'ESCALATED' && (
                <div className="flex gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertCircle className="flex-shrink-0 h-5 w-5 text-amber-600 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-amber-800">Escalated to human support</p>
                    <p className="text-sm text-amber-700">
                      A support agent will respond shortly. They can see our full conversation.
                    </p>
                  </div>
                </div>
              )}

              {sendMessageMutation.isPending && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 px-4 py-3 rounded-lg text-sm text-gray-600 animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                    AI agent is typing...
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-gray-200 p-4 bg-white">
              {sendMessageMutation.isError && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
                  <XCircle className="h-4 w-4 flex-shrink-0" />
                  <span>Failed to send message. Please try again.</span>
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  placeholder="Type your message..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())
                  }
                  disabled={sendMessageMutation.isPending}
                  maxLength={2000}
                  className="flex-1"
                />
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || sendMessageMutation.isPending}
                  size="icon"
                  className="h-10 w-10"
                  aria-label="Send message"
                >
                  {sendMessageMutation.isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Send className="h-5 w-5" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-2 text-right">{input.length} / 2000</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { SupportChat };
