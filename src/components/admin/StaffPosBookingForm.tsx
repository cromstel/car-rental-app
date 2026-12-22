'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Calculator,
  CreditCard,
  User,
  Car,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useBranches } from '@/hooks/useBranches';
import { useVehicles } from '@/hooks/useVehicles';
import { useCustomers } from '@/hooks/useCustomers';

// Types from API responses
type Branch = { id: string; name: string; city: string; ghanaPostGpsCode: string };
type VehicleFromHook = {
  id: string;
  make: string;
  model: string;
  color?: string | null;
  plateNumber?: string | null;
  branchId: string;
  status: string;
  photos: string[];
  vehicleType: { id: string; name: string };
};
type Customer = {
  id: string;
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone: string;
};

const staffBookingSchema = z
  .object({
    customerEmail: z.string().email('Valid customer email is required'),
    customerFirstName: z.string().min(2, 'Customer first name is required'),
    customerLastName: z.string().min(2, 'Customer last name is required'),
    customerPhone: z.string().min(8, 'Phone number is required'),
    vehicleId: z.string().min(1, 'Please select a vehicle'),
    pickupBranchId: z.string().min(1, 'Pickup branch is required'),
    dropoffBranchId: z.string().min(1, 'Dropoff branch is required'),
    startDate: z.string().min(1, 'Pickup date & time is required'),
    endDate: z.string().min(1, 'Dropoff date & time is required'),
    paymentMethod: z.enum(['CASH', 'CARD', 'MOMO', 'INVOICE']),
    amountReceived: z.string().min(1, 'Amount is required'),
  })
  .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
    message: 'Dropoff date & time must be strictly after pickup date & time',
    path: ['endDate'],
  });

type StaffBookingValues = z.infer<typeof staffBookingSchema>;

export const StaffPosBookingForm = () => {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<{ id: string; totalGhs: number } | null>(
    null,
  );

  const { data: branchData, isLoading: branchesLoading } = useBranches();
  const { data: vehicleData, isLoading: vehiclesLoading } = useVehicles({ status: 'AVAILABLE' });
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const { data: customerData } = useCustomers({
    q: customerSearchQuery || undefined,
    pageSize: 50,
  });
  const customers = customerData?.customers ?? [];

  const form = useForm<StaffBookingValues>({
    resolver: zodResolver(staffBookingSchema),
    defaultValues: {
      customerEmail: '',
      customerFirstName: '',
      customerLastName: '',
      customerPhone: '',
      vehicleId: '',
      pickupBranchId: '',
      dropoffBranchId: '',
      startDate: '',
      endDate: '',
      paymentMethod: 'CASH',
      amountReceived: '',
    },
  });

  const pickupBranchId = form.watch('pickupBranchId');

  const onSubmit = async (values: StaffBookingValues) => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/pos/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          startDate: new Date(values.startDate).toISOString(),
          endDate: new Date(values.endDate).toISOString(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || json.message || 'Failed to create counter booking');
      }

      toast.success('Counter booking created & payment processed successfully!');
      setCreatedBooking({
        id: json.booking.id,
        totalGhs: json.booking.totalGhs,
      });
    } catch (error: unknown) {
      const err = error as Error & { message: string };
      toast.error(err.message || 'Failed to process POS booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdBooking) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-card border border-border shadow-xl text-center space-y-6 rounded-none">
        <div className="w-16 h-16 bg-green-100 text-green-600 flex items-center justify-center mx-auto rounded-none">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold font-display">Counter Booking Successful</h2>
          <p className="text-sm text-muted-foreground">
            Booking reference{' '}
            <span className="font-mono font-semibold text-foreground">#{createdBooking.id}</span>{' '}
            has been confirmed and payment recorded via POS desk.
          </p>
        </div>
        <div className="p-4 bg-muted/50 border border-border flex justify-between items-center text-sm rounded-none">
          <span className="text-muted-foreground">Total Settled:</span>
          <span className="text-lg font-bold font-display text-foreground">
            GH₵ {Number(createdBooking.totalGhs).toFixed(2)}
          </span>
        </div>
        <div className="flex gap-4 justify-center pt-2">
          <Button
            onClick={() => {
              setCreatedBooking(null);
              form.reset();
            }}
            variant="outline"
            className="rounded-none py-2 px-4"
          >
            Create Another Booking
          </Button>
          <Button onClick={() => router.push(`/admin/bookings`)} className="rounded-none py-2 px-4">
            View All Bookings
          </Button>
        </div>
      </div>
    );
  }

  const branches = branchData?.branches ?? ([] as Branch[]);
  const allVehicles = vehicleData?.vehicles ?? ([] as VehicleFromHook[]);
  const branchVehicles = pickupBranchId
    ? allVehicles.filter((v) => v.branchId === pickupBranchId)
    : allVehicles;

  return (
    <div className="max-w-3xl mx-auto bg-card border border-border shadow-lg p-6 sm:p-8 space-y-8 rounded-none">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold font-display flex items-center gap-2">
            <Calculator className="w-6 h-6 text-primary" /> Front Desk POS & Walk-in Booking
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create rental contracts and collect walk-in payments on behalf of customers visiting the
            branch.
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Customer Section */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <User className="w-4 h-4" /> 1. Customer Details (Walk-in)
              </h3>
              <div className="w-full sm:w-80 flex flex-col gap-1.5">
                <Input
                  placeholder="Search by name, contact, or ID..."
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  className="w-full h-8 text-xs py-1 px-2 rounded-none bg-muted/30"
                />
                <Select
                  onValueChange={(custId) => {
                    const selectedCust = customers.find((c) => c.id === custId);
                    if (selectedCust) {
                      form.setValue('customerEmail', selectedCust.email || '');
                      form.setValue(
                        'customerFirstName',
                        selectedCust.firstName || selectedCust.fullName.split(' ')[0] || '',
                      );
                      form.setValue(
                        'customerLastName',
                        selectedCust.lastName ||
                          selectedCust.fullName.split(' ').slice(1).join(' ') ||
                          '',
                      );
                      form.setValue('customerPhone', selectedCust.phone || '');
                    }
                  }}
                >
                  <SelectTrigger className="w-full h-9 py-1 px-3 text-xs rounded-none bg-muted/50">
                    <SelectValue
                      placeholder={
                        customers.length === 0
                          ? 'No customers found'
                          : 'Select from matching customers...'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="rounded-none">
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        {c.fullName} ({c.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="customerFirstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Kwame"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customerLastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Mensah"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customerEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="customer@example.com"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customerPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+233 24 123 4567"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Vehicle & Branches */}
          <div className="space-y-4 pt-4 border-t border-border">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Car className="w-4 h-4" /> 2. Vehicle & Location
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="pickupBranchId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pickup Branch</FormLabel>
                    <Select
                      onValueChange={(val) => {
                        field.onChange(val);
                        form.setValue('vehicleId', ''); // Reset vehicle when branch changes
                      }}
                      value={field.value}
                      disabled={branchesLoading}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full h-10 py-2 px-3 rounded-none">
                          <SelectValue
                            placeholder={branchesLoading ? 'Loading branches...' : 'Select branch'}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dropoffBranchId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dropoff Branch</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={branchesLoading}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full h-10 py-2 px-3 rounded-none">
                          <SelectValue
                            placeholder={branchesLoading ? 'Loading branches...' : 'Select branch'}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="vehicleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vehicle License Plate</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={vehiclesLoading || !pickupBranchId}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full h-10 py-2 px-3 rounded-none">
                          <SelectValue
                            placeholder={
                              !pickupBranchId
                                ? 'Select pickup branch first'
                                : branchVehicles.length === 0
                                  ? 'No available vehicles at branch'
                                  : 'Select license plate'
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        {branchVehicles.map((v: VehicleFromHook) => {
                          const plate = v.plateNumber || 'GH-0000-00';
                          return (
                            <SelectItem key={v.id} value={v.id}>
                              {plate} — {v.make} {v.model} ({v.color || 'Standard'})
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Dates & Schedule */}
          <div className="space-y-4 pt-4 border-t border-border">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4" /> 3. Rental Schedule
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date & Time</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date & Time</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* POS Payment */}
          <div className="space-y-4 pt-4 border-t border-border">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> 4. Front Desk POS Payment
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>POS Payment Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full h-10 py-2 px-3 rounded-none">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        <SelectItem value="CASH">Cash (Branch Counter)</SelectItem>
                        <SelectItem value="CARD">POS Terminal Card</SelectItem>
                        <SelectItem value="MOMO">Mobile Money (Merchant)</SelectItem>
                        <SelectItem value="INVOICE">Corporate Invoice</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="h-5">
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="amountReceived"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Amount Tendered (GH₵)</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        className="w-full h-10 py-2 px-3 rounded-none"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-muted-foreground h-5 flex items-center">
                      Total cash/card collected at desk
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="pt-6 border-t border-border flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/admin/bookings')}
              className="rounded-none py-2 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-w-[160px] rounded-none py-2 px-4"
            >
              {isSubmitting ? 'Processing POS...' : 'Complete & Confirm Booking'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};
