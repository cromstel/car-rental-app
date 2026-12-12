import { requireRole } from '@/lib/auth/require-staff-session';
import { TestimonialsAdminPanel } from '@/components/dashboard/TestimonialsAdminPanel';

/**
 * Testimonial & Review Moderation Page — allows admins and support managers
 * to view, approve, unpublish, or delete user-submitted testimonies.
 */
const TestimonialsAdminPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Testimonial & Review Moderation</h1>
        <p className="text-sm text-muted-foreground">
          Review user-submitted testimonies and ratings. Publish approved reviews to the landing
          page carousel or remove inappropriate content.
        </p>
      </div>

      <TestimonialsAdminPanel />
    </div>
  );
};

export default TestimonialsAdminPage;
