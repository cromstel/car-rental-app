import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/require-staff-session';
import { StaffPosBookingForm } from '@/components/admin/StaffPosBookingForm';

export const metadata: Metadata = {
  title: 'Front Desk POS & Walk-in Booking',
};

const StaffPosBookingPage = async () => {
  await requireRole(
    'GLOBAL_SUPER_ADMIN',
    'BRANCH_ADMIN',
    'BRANCH_MANAGER',
    'STAFF',
    'CUSTOMER_SUPPORT',
  );

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8">
      <StaffPosBookingForm />
    </div>
  );
};

export default StaffPosBookingPage;
