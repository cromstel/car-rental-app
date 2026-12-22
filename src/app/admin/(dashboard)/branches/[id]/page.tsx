/* eslint-disable no-underscore-dangle */

'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Building2,
  Users,
  Briefcase,
  ShieldCheck,
  MapPin,
  Phone,
  Clock,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDepartments } from '@/hooks/useDepartments';

export default function BranchDetailPage() {
  const params = useParams();
  const router = useRouter();
  const branchId = params.id as string;

  const { data: branchData, isLoading: branchLoading } = useQuery({
    queryKey: ['branch', branchId],
    queryFn: async () => {
      const res = await fetch(`/api/branches/${branchId}`);
      if (!res.ok) throw new Error('Failed to load branch details');
      const json = await res.json();
      return json.branch;
    },
  });

  const { data: departments, isLoading: deptLoading } = useDepartments(branchId);

  const { data: staffData, isLoading: staffLoading } = useQuery({
    queryKey: ['staff-by-branch', branchId],
    queryFn: async () => {
      const res = await fetch('/api/users');
      if (!res.ok) throw new Error('Failed to load staff');
      const json = await res.json();
      return (json.users || []).filter((u: any) => u.branchId === branchId);
    },
  });

  if (branchLoading || deptLoading || staffLoading) {
    return (
      <div className="p-8 text-center text-muted-foreground">Loading branch organization...</div>
    );
  }

  if (!branchData) {
    return <div className="p-8 text-center text-muted-foreground">Branch not found</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/admin/branches')}
            className="rounded-none"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Branches
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold">{branchData.name}</h1>
              <Badge variant={branchData.active ? 'success' : 'outline'} className="rounded-none">
                {branchData.active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Branch ID: <span className="font-mono">{branchData.id}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Location & Contact</CardTitle>
            <MapPin className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div>
              <span className="text-muted-foreground">City:</span> {branchData.city}
            </div>
            <div>
              <span className="text-muted-foreground">Address:</span> {branchData.address}
            </div>
            <div>
              <span className="text-muted-foreground">GPS Code:</span>{' '}
              <span className="font-mono">{branchData.ghanaPostGpsCode}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Phone:</span> {branchData.contactPhone || '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Hours:</span> {branchData.operatingHours}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Branch Leadership</CardTitle>
            <ShieldCheck className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div>
              <span className="text-muted-foreground">Branch Manager:</span>{' '}
              {branchData.manager ? (
                <span className="font-medium text-primary">
                  {branchData.manager.fullName || branchData.manager.email}
                </span>
              ) : (
                <span className="text-amber-600 font-medium">Unassigned (Required)</span>
              )}
            </div>
            <div>
              <span className="text-muted-foreground">Departments:</span> {departments?.length || 0}
            </div>
            <div>
              <span className="text-muted-foreground">Total Staff:</span> {staffData?.length || 0}{' '}
              assigned
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Organizational Overview</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Every branch requires at least one department and a designated manager. Employees
              belong strictly to this branch and its departments.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold font-display">Departments in {branchData.name}</h2>
          <Button
            onClick={() => router.push('/admin/departments')}
            variant="outline"
            size="sm"
            className="rounded-none"
          >
            Manage Departments
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Department Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Staff Count</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments && departments.length > 0 ? (
              departments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-medium">{dept.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs rounded-none">
                      {dept.code}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {dept.manager?.fullName || <span className="text-amber-600">Unassigned</span>}
                  </TableCell>
                  <TableCell>{dept._count?.staff || 0} staff</TableCell>
                  <TableCell>
                    <Badge variant={dept.active ? 'success' : 'outline'} className="rounded-none">
                      {dept.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                  No departments found for this branch. Every branch must have at least one
                  department.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-4 pt-4">
        <h2 className="text-lg font-semibold font-display">Staff Assigned to {branchData.name}</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staffData && staffData.length > 0 ? (
              staffData.map((staff: any) => (
                <TableRow key={staff.id}>
                  <TableCell className="font-medium">
                    {staff.fullName || `${staff.firstName} ${staff.lastName}`}
                  </TableCell>
                  <TableCell>{staff.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="rounded-none">
                      {staff.role}
                    </Badge>
                  </TableCell>
                  <TableCell>{staff.department}</TableCell>
                  <TableCell>
                    <Badge variant={staff.active ? 'success' : 'outline'} className="rounded-none">
                      {staff.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                  No staff members currently assigned to this branch.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
