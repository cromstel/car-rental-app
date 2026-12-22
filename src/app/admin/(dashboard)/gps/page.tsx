import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, Bus, CheckCircle, Clock, MapPin, TrendingUp } from 'lucide-react';

/**
 * GPS Dashboard — PRD §6.8 "GPS Tracking & Geofencing".
 *
 * Central hub for all GPS-related operations:
 * - Health monitoring of GPS providers
 * - Vehicle tracking status
 * - Active incidents
 * - Quick links to related pages
 */

const GpsHealthCard = async function GpsHealthCard() {
  const { prisma } = await import('@/lib/db/prisma');
  const { refreshProviderHealth } = await import('@/lib/gps');

  const health = await refreshProviderHealth();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle className="h-5 w-5" />
          GPS Provider Health
        </CardTitle>
        <CardDescription>Current status of Cartrack and Tramigo APIs</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium">Cartrack (Primary)</p>
              <p className="text-sm text-muted-foreground">
                Status: {health.CARTRACK.healthy ? 'Healthy' : 'Down'}
                {health.CARTRACK.latencyMs !== null && ` • ${health.CARTRACK.latencyMs}ms latency`}
              </p>
            </div>
            <div
              className={`h-3 w-3 rounded-full ${health.CARTRACK.healthy ? 'bg-green-500' : 'bg-red-500'}`}
            />
          </div>
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium">Tramigo (Failover)</p>
              <p className="text-sm text-muted-foreground">
                Status: {health.TRAMIGO.healthy ? 'Healthy' : 'Down'}
                {health.TRAMIGO.latencyMs !== null && ` • ${health.TRAMIGO.latencyMs}ms latency`}
              </p>
            </div>
            <div
              className={`h-3 w-3 rounded-full ${health.TRAMIGO.healthy ? 'bg-green-500' : 'bg-red-500'}`}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const GpsStatsCard = async function GpsStatsCard() {
  const { prisma } = await import('@/lib/db/prisma');

  const now = new Date();
  const RECENT_FIX_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
  const STALE_FIX_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

  const [totalVehicles, trackingVehicles, staleVehicles] = await Promise.all([
    prisma.vehicle.count({ where: { gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] } } }),
    prisma.gPSTrackingLog.groupBy({
      by: ['vehicleId'],
      where: {
        vehicle: { gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] } },
        timestamp: { gte: new Date(now.getTime() - RECENT_FIX_THRESHOLD_MS) },
      },
      _count: { _id: true },
    }),
    prisma.gPSTrackingLog.groupBy({
      by: ['vehicleId'],
      where: {
        vehicle: { gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] } },
        timestamp: {
          gte: new Date(now.getTime() - RECENT_FIX_THRESHOLD_MS),
          lt: new Date(now.getTime() - STALE_FIX_THRESHOLD_MS),
        },
      },
      _count: { _id: true },
    }),
  ]);

  const offlineVehicles = totalVehicles - trackingVehicles.length;
  const trackingPercent =
    totalVehicles > 0 ? Math.round((trackingVehicles.length / totalVehicles) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bus className="h-5 w-5" />
          Vehicle Tracking Status
        </CardTitle>
        <CardDescription>Real-time GPS position updates</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold">{totalVehicles}</p>
            <p className="text-sm text-muted-foreground">Total Vehicles</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">{trackingVehicles.length}</p>
            <p className="text-sm text-muted-foreground">Tracking</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-yellow-600">{staleVehicles.length}</p>
            <p className="text-sm text-muted-foreground">Stale (1h+)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-red-600">{offlineVehicles}</p>
            <p className="text-sm text-muted-foreground">Offline</p>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Data freshness</span>
            <span className="font-medium">{trackingPercent}% tracking coverage</span>
          </div>
          <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 transition-all"
              style={{ width: `${trackingPercent}%` }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const RecentIncidentsCard = async function RecentIncidentsCard() {
  const { prisma } = await import('@/lib/db/prisma');
  const { planIncidentResponse } = await import('@/lib/gps/safety');

  const incidents = await prisma.incident.findMany({
    where: { status: 'OPEN' },
    include: {
      vehicle: {
        select: { plateNumber: true, make: true, model: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          Recent Incidents
        </CardTitle>
        <CardDescription>
          {incidents.length} open incident{incidents.length !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {incidents.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No active incidents</p>
        ) : (
          <div className="space-y-3">
            {incidents.map((incident) => {
              const plan = planIncidentResponse({
                type: incident.type as 'SOS' | 'THEFT' | 'GEOFENCE',
                lat: incident.lat,
                lng: incident.lng,
              });

              const severityColors = {
                CRITICAL: 'bg-red-100 border-red-200 text-red-800',
                HIGH: 'bg-amber-100 border-amber-200 text-amber-800',
                MEDIUM: 'bg-blue-100 border-blue-200 text-blue-800',
              }[plan.severity];

              return (
                <div
                  key={incident.id}
                  className={`flex items-start gap-3 p-3 border rounded-lg ${severityColors}`}
                >
                  <span className="text-xs font-medium uppercase">{incident.type}</span>
                  <div className="flex-1">
                    <p className="font-medium text-sm">
                      {incident.type === 'GEOFENCE'
                        ? `Vehicle ${incident.vehicle?.plateNumber} left permitted area`
                        : incident.type === 'SOS'
                          ? 'Emergency SOS received'
                          : 'Theft reported'}
                    </p>
                    <p className="text-xs opacity-80">
                      {new Date(incident.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-4">
          <Link href="/admin/incidents" className="w-full">
            <Button variant="outline" size="sm" className="w-full justify-center">
              View all incidents
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default function GpsDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">GPS Tracking & Geofencing</h1>
        <p className="text-muted-foreground">
          Real-time fleet tracking, geofence monitoring, and incident management for CIT Car
          Rentals.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <GpsHealthCard />
        <GpsStatsCard />
        <RecentIncidentsCard />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Access GPS-related tools and reports</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Link href="/admin/fleet-map" className="w-full">
              <Button variant="outline" className="w-full justify-start">
                <MapPin className="mr-2 h-4 w-4" />
                Live Fleet Map
              </Button>
            </Link>
            <Link href="/admin/geofences" className="w-full">
              <Button variant="outline" className="w-full justify-start">
                <TrendingUp className="mr-2 h-4 w-4" />
                Geofence Management
              </Button>
            </Link>
            <Link href="/admin/gps/trips" className="w-full">
              <Button variant="outline" className="w-full justify-start">
                <Clock className="mr-2 h-4 w-4" />
                Trip History & Telemetry
              </Button>
            </Link>
            <Link href="/admin/incidents" className="w-full">
              <Button variant="outline" className="w-full justify-start">
                <AlertCircle className="mr-2 h-4 w-4" />
                All Incidents
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Geofence Alerts</CardTitle>
            <CardDescription>Configure operating area boundaries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p className="mb-2">Geofences define permitted operating areas for vehicles.</p>
              <ul className="text-xs space-y-1 ml-4 list-disc">
                <li>Circle fences: Central point + radius (km)</li>
                <li>Polygon fences: Custom boundary vertices</li>
                <li>Fleet-wide: Apply to all vehicles</li>
                <li>Branch-scoped: Apply to specific location</li>
              </ul>
            </div>
            <Link href="/admin/geofences">
              <Button className="w-full">Manage Geofences</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
