import { requireRole } from '@/lib/auth/require-staff-session';
import { FleetVehiclesPanel } from '@/components/dashboard/FleetVehiclesPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import VehicleTypesPage from './types/page';

/**
 * Fleet Management & Vehicle Types — PRD §6.3, GUIDE.md §4.
 * Combined into tabbed views under /admin/fleet to keep the sidebar clean and uncluttered.
 */
export default async function FleetPage() {
  await requireRole('GLOBAL_SUPER_ADMIN', 'FLEET_MANAGER', 'BRANCH_MANAGER', 'STAFF');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Fleet Management</h1>
        <p className="text-sm text-muted-foreground">
          Manage your vehicle fleet inventory, statuses, maintenance, and vehicle types (PRD §6.3).
        </p>
      </div>

      <Tabs defaultValue="vehicles" className="flex flex-col gap-6">
        <TabsList className="grid w-full grid-cols-2 lg:w-[350px]">
          <TabsTrigger value="vehicles">Fleet Vehicles</TabsTrigger>
          <TabsTrigger value="types">Vehicle Types</TabsTrigger>
        </TabsList>

        <TabsContent value="vehicles" className="flex flex-col gap-4">
          <FleetVehiclesPanel />
        </TabsContent>

        <TabsContent value="types" className="flex flex-col gap-4">
          <VehicleTypesPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
