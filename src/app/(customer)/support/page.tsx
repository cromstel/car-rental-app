import { requireCustomerSession } from '@/lib/auth/require-customer-session';
import { ChatWidget } from '@/components/support/chat-widget';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageSquare, Clock, AlertCircle } from 'lucide-react';

export const metadata = {
  title: 'Customer Support',
  description: 'Get help from our AI support agent or escalate to a human agent',
};

const SupportPage = async () => {
  await requireCustomerSession();

  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-3 sm:px-4 lg:px-6 py-4">
      {/* Header */}
      <header className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary/15 via-primary/5 to-card border border-primary/20 p-5 shadow-sm text-center">
        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center gap-2">
          <div className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-primary/20 text-primary shadow-xs">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Customer Support</h1>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Get instant answers 24/7 from our AI support agent or escalate to a human specialist
              when needed.
            </p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chat Widget */}
        <div className="lg:col-span-2">
          <ChatWidget />
        </div>

        {/* Info Sidebar */}
        <div className="space-y-6">
          {/* How it works */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-display">
                <MessageSquare className="w-5 h-5 text-primary" />
                How it works
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">1. Ask a question</p>
                <p className="mt-0.5">Type your question and send it to our AI support agent.</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">2. Get instant help</p>
                <p className="mt-0.5">
                  The AI agent will provide immediate guidance on your issue.
                </p>
              </div>
              <div>
                <p className="font-semibold text-foreground">3. Escalate if needed</p>
                <p className="mt-0.5">
                  For urgent or complex issues, you&apos;ll be connected to a human specialist.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Response time */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-display">
                <Clock className="w-5 h-5 text-primary" />
                Response time
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p>
                AI responses are instant 24/7. Human escalations are handled within 2-4 business
                hours.
              </p>
            </CardContent>
          </Card>

          {/* Common issues */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-display">
                <AlertCircle className="w-5 h-5 text-primary" />
                Quick answers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">Cancellations</p>
                <p className="text-muted-foreground">Free if cancelled 24+ hours before pickup</p>
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">Verification</p>
                <p className="text-muted-foreground">
                  Required via Smile ID before your first booking
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">SOS Button</p>
                <p className="text-muted-foreground">Call 112 for emergencies; alert us in-app</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
};

export default SupportPage;
