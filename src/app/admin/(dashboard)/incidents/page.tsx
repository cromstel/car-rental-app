import { requireRole } from '@/lib/auth/require-staff-session';
import { IncidentsPanel } from '@/components/dashboard/IncidentsPanel';

/**
 * Incidents — PRD §6.9. SOS alerts, geofence breaches and theft reports in
 * one queue. Role re-checked here as well as in the API routes behind it
 * (IMPLEMENT.md §12, CVE-2025-29927).
 */
const IncidentsPage = async () => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Incidents Management</h1>
        <p className="text-sm text-muted-foreground">
          Sorted by severity, then by how long each has been waiting — an SOS that came in twenty
          minutes ago sits above a geofence breach that just landed. Remote immobilization is
          restricted to Fleet Managers and Administrators, and a failed Start Prevent is always
          reported as a failure, never silently.
        </p>
      </div>

      <IncidentsPanel />
    </div>
  );
};

export default IncidentsPage;
