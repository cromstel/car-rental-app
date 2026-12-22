import { requireRole } from '@/lib/auth/require-staff-session';
import { PaymentGatewaySettingsPanel } from '@/components/dashboard/PaymentGatewaySettingsPanel';

/**
 * Payment Gateway Management Settings — PRD §6.6 / IMPLEMENT.md §6.
 */
const PaymentGatewaySettingsPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Payment Gateway Management</h1>
        <p className="text-sm text-muted-foreground">
          Configure Paystack API integration, webhook HMAC signing secrets, live/test modes, and
          currency routing (PRD §6.6).
        </p>
      </div>

      <PaymentGatewaySettingsPanel />
    </div>
  );
};

export default PaymentGatewaySettingsPage;
