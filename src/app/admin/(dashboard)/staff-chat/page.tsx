'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Users,
  Building,
  HelpCircle,
  Send,
  CheckCircle,
  Search,
  Shield,
  User,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  image?: string | null;
  role: string;
  department: string;
}

interface MessageItem {
  id: string;
  ticketNumber?: string | null;
  senderId: string;
  recipientId?: string | null;
  channel: string;
  department?: string | null;
  subject?: string | null;
  body: string;
  isResolved: boolean;
  createdAt: string;
  sender: StaffUser;
  recipient?: StaffUser | null;
}

export default function StaffChatPage() {
  const [activeTab, setActiveTab] = useState<'DIRECT' | 'DEPARTMENT' | 'INTERNAL_SUPPORT'>(
    'DIRECT',
  );
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<StaffUser | null>(null);
  const [selectedDept, setSelectedDept] = useState<string>('OPERATIONS');
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const departments = [
    'OPERATIONS',
    'FLEET_MAINTENANCE',
    'FINANCE_BILLING',
    'CUSTOMER_SUPPORT',
    'IT_ENGINEERING',
    'EXECUTIVE',
  ];

  useEffect(() => {
    fetch('/api/admin/staff-members')
      .then((res) => res.json())
      .then((data) => {
        if (data.staffMembers) {
          setStaffList(data.staffMembers);

          if (data.staffMembers.length > 0 && !selectedRecipient) {
            setSelectedRecipient(data.staffMembers[0]);
          }
        }
      })
      .catch(() => toast.error('Failed to fetch staff members'));
  }, [selectedRecipient]);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('channel', activeTab);
      if (activeTab === 'DIRECT' && selectedRecipient) {
        params.set('recipientId', selectedRecipient.id);
      } else if (activeTab === 'DEPARTMENT') {
        params.set('department', selectedDept);
      }

      const res = await fetch(`/api/admin/staff-chat?${params}`);
      const data = await res.json();
      if (res.ok && data.messages) {
        setMessages(data.messages);
      }
    } catch {
      // Silently retry on interval poll failure to prevent toast spam
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedRecipient, selectedDept]);

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 5000); // Poll every 5s for real-time chat feel
    return () => clearInterval(interval);
  }, [loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      const res = await fetch('/api/admin/staff-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: activeTab,
          recipientId: activeTab === 'DIRECT' && selectedRecipient ? selectedRecipient.id : null,
          department: activeTab === 'DEPARTMENT' ? selectedDept : null,
          subject: activeTab === 'INTERNAL_SUPPORT' ? subjectInput : null,
          body: newMessage,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send');

      setNewMessage('');
      setSubjectInput('');
      loadMessages();
    } catch (err) {
      toast.error((err as Error).message || 'Failed to send message');
    }
  };

  const handleToggleResolve = async (msgId: string, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/admin/staff-chat/${msgId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isResolved: !currentStatus }),
      });
      if (!res.ok) throw new Error('Failed to update ticket status');
      loadMessages();
      toast.success('Ticket status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const filteredStaff = staffList.filter(
    (s) =>
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.department.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold font-display flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-primary" /> Staff Communication & Internal
            Support
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time direct messaging, department broadcast channels, and internal IT/support
            tickets.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('DIRECT')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'DIRECT'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" /> Direct Messaging
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('DEPARTMENT')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'DEPARTMENT'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building className="w-4 h-4" /> Department Broadcasts
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('INTERNAL_SUPPORT')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'INTERNAL_SUPPORT'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <HelpCircle className="w-4 h-4" /> Internal Support & IT Tickets
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar / Selector */}
        {activeTab === 'DIRECT' && (
          <div className="bg-card border border-border p-4 space-y-4 rounded-none lg:col-span-5 shadow-sm h-[600px] flex flex-col">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs rounded-none bg-muted/30"
              />
            </div>
            <div className="space-y-1 overflow-y-auto flex-1">
              {filteredStaff.map((staff) => (
                <button
                  type="button"
                  key={staff.id}
                  onClick={() => setSelectedRecipient(staff)}
                  className={`w-full text-left p-3 rounded-none transition-colors border flex items-center gap-3 ${
                    selectedRecipient?.id === staff.id
                      ? 'bg-primary/10 border-primary font-semibold'
                      : 'bg-card border-border hover:bg-muted/50'
                  }`}
                >
                  {staff.image ? (
                    <img
                      src={staff.image}
                      alt={staff.fullName}
                      className="w-8 h-8 rounded-full object-cover border border-border"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                      {staff.fullName.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 overflow-hidden">
                    <div className="text-sm font-medium text-foreground truncate">
                      {staff.fullName}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center justify-between mt-0.5">
                      <span className="truncate">{staff.department}</span>
                      <span className="bg-muted px-1 py-0.5 text-[10px] font-mono">
                        {staff.role}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'DEPARTMENT' && (
          <div className="bg-card border border-border p-4 space-y-3 rounded-none lg:col-span-5 shadow-sm h-[600px] flex flex-col">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Select Department
            </h3>
            <div className="space-y-1 overflow-y-auto flex-1">
              {departments.map((dept) => (
                <button
                  type="button"
                  key={dept}
                  onClick={() => setSelectedDept(dept)}
                  className={`w-full text-left p-3 rounded-none transition-colors border text-sm font-medium ${
                    selectedDept === dept
                      ? 'bg-primary/10 border-primary font-semibold text-primary'
                      : 'bg-card border-border hover:bg-muted/50 text-foreground'
                  }`}
                >
                  {dept.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'INTERNAL_SUPPORT' && (
          <div className="bg-card border border-border p-4 space-y-3 rounded-none lg:col-span-5 shadow-sm h-[600px] flex flex-col">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Internal Helpdesk
            </h3>
            <p className="text-xs text-muted-foreground">
              Submit requests or report issues to IT Engineering, Finance, or Executive
              Administration. All staff can view their own tickets; admins and IT can resolve them.
            </p>
          </div>
        )}

        {/* Chat / Message Area */}
        <div
          className={`bg-card border border-border rounded-none flex flex-col h-[600px] shadow-sm ${activeTab === 'DIRECT' || activeTab === 'DEPARTMENT' ? 'lg:col-span-7' : 'lg:col-span-7'}`}
        >
          {/* Header */}
          <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold font-display">
                {activeTab === 'DIRECT' && selectedRecipient
                  ? `Chat with ${selectedRecipient.fullName} (${selectedRecipient.role})`
                  : activeTab === 'DEPARTMENT'
                    ? `${selectedDept.replace('_', ' ')} Department Channel`
                    : activeTab === 'INTERNAL_SUPPORT'
                      ? 'Internal IT & Support Ticketing'
                      : ''}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeTab === 'DIRECT' && selectedRecipient ? selectedRecipient.email : ''}
                {activeTab === 'DEPARTMENT' ? 'Broadcast message to all department members' : ''}
                {activeTab === 'INTERNAL_SUPPORT'
                  ? 'Get assistance from internal technical and admin teams'
                  : ''}
              </p>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/10">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground space-y-2">
                <MessageSquare className="w-8 h-8 opacity-40" />
                <p className="text-sm">No messages yet. Start the conversation below!</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-4 bg-card border border-border rounded-none space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      {msg.sender.image ? (
                        <img
                          src={msg.sender.image}
                          alt={msg.sender.fullName}
                          className="w-7 h-7 rounded-full object-cover border border-border"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">
                          {msg.sender.fullName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-foreground">
                            {msg.sender.fullName}
                          </span>
                          <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 font-mono">
                            {msg.sender.role}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({msg.sender.department})
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(msg.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {msg.ticketNumber && (
                    <div className="inline-block bg-primary/10 text-primary px-2 py-0.5 text-xs font-mono font-bold mb-1">
                      {msg.ticketNumber}
                    </div>
                  )}

                  <p className="text-sm text-foreground whitespace-pre-wrap">{msg.body}</p>

                  {activeTab === 'INTERNAL_SUPPORT' && (
                    <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs">
                      <span
                        className={`font-semibold px-2 py-0.5 ${msg.isResolved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}
                      >
                        {msg.isResolved ? 'Resolved' : 'Open Ticket'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleResolve(msg.id, msg.isResolved)}
                        className="text-primary hover:underline font-medium flex items-center gap-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />{' '}
                        {msg.isResolved ? 'Reopen Ticket' : 'Mark Resolved'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Input Form */}
          <form onSubmit={handleSend} className="p-4 border-t border-border bg-card space-y-3">
            {activeTab === 'INTERNAL_SUPPORT' && (
              <Input
                placeholder="Ticket Subject / Title..."
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                className="w-full h-9 rounded-none text-xs"
              />
            )}
            <div className="flex gap-2">
              <Input
                placeholder={
                  activeTab === 'DIRECT'
                    ? `Type a message to ${selectedRecipient?.fullName || 'colleague'}...`
                    : activeTab === 'DEPARTMENT'
                      ? `Broadcast to ${selectedDept.replace('_', ' ')}...`
                      : 'Describe your issue or request for internal support...'
                }
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 h-10 rounded-none text-sm"
              />
              <Button type="submit" className="rounded-none px-6 h-10">
                <Send className="w-4 h-4 mr-2" /> Send
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
