import { requireRole } from '@/lib/auth/require-staff-session';
import { NewsletterSubscribersPanel } from '@/components/dashboard/NewsletterSubscribersPanel';

/**
 * Newsletter Subscribers Management Page — allows administrators and support managers
 * to view, search, and export email newsletter subscribers.
 */
const NewsletterSubscribersPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Newsletter Subscribers</h1>
        <p className="text-sm text-muted-foreground">
          Manage email subscribers captured from the website newsletter section. Export lists to CSV
          for email marketing campaigns.
        </p>
      </div>

      <NewsletterSubscribersPanel />
    </div>
  );
};

export default NewsletterSubscribersPage;
