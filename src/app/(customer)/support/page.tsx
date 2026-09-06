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
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Customer Support</h1>
        <p className="mt-2 text-gray-600">
          Get help with your bookings, payments, and account questions
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Widget */}
        <div className="lg:col-span-2">
          <ChatWidget />
        </div>

        {/* Info Sidebar */}
        <div className="space-y-4">
          {/* How it works */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquare className="w-5 h-5" />
                How it works
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-600">
              <div>
                <p className="font-semibold text-gray-900">1. Ask a question</p>
                <p>Type your question and send it to our AI support agent.</p>
              </div>
              <div>
                <p className="font-semibold text-gray-900">2. Get instant help</p>
                <p>The AI agent will provide guidance on your issue.</p>
              </div>
              <div>
                <p className="font-semibold text-gray-900">3. Escalate if needed</p>
                <p>For urgent or complex issues, you&apos;ll be connected to a human agent.</p>
              </div>
            </CardContent>
          </Card>

          {/* Response time */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="w-5 h-5" />
                Response time
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600">
              <p>
                AI responses are instant. Human escalations are typically handled within 2–4
                business hours during business hours.
              </p>
            </CardContent>
          </Card>

          {/* Common issues */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertCircle className="w-5 h-5" />
                Quick answers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="space-y-1">
                <p className="font-semibold text-gray-900">Cancellations</p>
                <p className="text-gray-600">Free if cancelled 24+ hours before pickup</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-gray-900">Verification</p>
                <p className="text-gray-600">Required before your first booking</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-gray-900">SOS Button</p>
                <p className="text-gray-600">Call 112 for emergencies; alert us in-app</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SupportPage;
