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
    <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-12">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground">Customer Support</h1>
        <p className="mt-2 text-muted-foreground text-base">
          Get help with your bookings, payments, and account questions instantly via our AI agent or human support team.
        </p>
      </div>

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
                <MessageSquare className="w-5 h-5 text-gold" />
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
                <p className="mt-0.5">The AI agent will provide immediate guidance on your issue.</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">3. Escalate if needed</p>
                <p className="mt-0.5">For urgent or complex issues, you&apos;ll be connected to a human specialist.</p>
              </div>
            </CardContent>
          </Card>

          {/* Response time */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-display">
                <Clock className="w-5 h-5 text-gold" />
                Response time
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p>
                AI responses are instant 24/7. Human escalations are handled within 2–4 business hours.
              </p>
            </CardContent>
          </Card>

          {/* Common issues */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-display">
                <AlertCircle className="w-5 h-5 text-gold" />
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
                <p className="text-muted-foreground">Required via Smile ID before your first booking</p>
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
