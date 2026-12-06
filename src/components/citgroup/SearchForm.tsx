'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Car, Plane, Building2, MapPin, Calendar, Users, Briefcase, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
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
import { useVehicleTypes } from '@/hooks/useVehicleTypes';

const searchFormSchema = z
  .object({
    branchId: z.string().min(1, 'Choose a pickup location'),
    vehicleTypeId: z.string().optional(),
    startDate: z.string().min(1, 'Choose a start date'),
    endDate: z.string().min(1, 'Choose a return date'),
    flightNumber: z.string().optional(),
    companyName: z.string().optional(),
    employeeCount: z.string().optional(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the start date',
    path: ['endDate'],
  });

type SearchFormValues = z.infer<typeof searchFormSchema>;

const ANY_TYPE = 'ANY';
const todayIso = () => new Date().toISOString().slice(0, 10);
const defaultEndDateIso = () => {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
};

export type AvailabilitySearch = {
  branchId: string;
  dropoffBranchId?: string;
  vehicleTypeId?: string;
  startDate: string;
  endDate: string;
  serviceType: 'car' | 'airport' | 'corporate';
  flightNumber?: string;
  companyName?: string;
  employeeCount?: string;
};

/**
 * Creative Booking Widget with Tabs: Rent a car, Airport Transfer, and Corporate Rental.
 * Features modern design, glassmorphic card elements, and fully functional inputs with far-right placeholder icons.
 */
export const CITGroupSearchForm = ({
  onSearch,
}: {
  onSearch: (search: AvailabilitySearch) => void;
}) => {
  const [activeTab, setActiveTab] = useState<'car' | 'airport' | 'corporate'>('car');
  const { data: branchData } = useBranches();
  const { data: vehicleTypeData } = useVehicleTypes();

  const form = useForm<SearchFormValues>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: {
      branchId: '',
      vehicleTypeId: ANY_TYPE,
      startDate: todayIso(),
      endDate: defaultEndDateIso(),
      flightNumber: '',
      companyName: '',
      employeeCount: '1-10',
    },
  });

  const activeBranches = branchData?.branches.filter((branch) => branch.active) ?? [];
  const vehicleTypes = vehicleTypeData?.vehicleTypes;

  const onSubmit = form.handleSubmit((values) => {
    onSearch({
      branchId: values.branchId,
      vehicleTypeId:
        values.vehicleTypeId && values.vehicleTypeId !== ANY_TYPE
          ? values.vehicleTypeId
          : undefined,
      startDate: values.startDate,
      endDate: values.endDate,
      serviceType: activeTab,
      flightNumber: values.flightNumber,
      companyName: values.companyName,
      employeeCount: values.employeeCount,
    });
  });

  return (
    <div className="relative space-y-8">
      {/* Absolute decorative glow background */}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-3/4 h-24 bg-accent/10 blur-[90px] rounded-full pointer-events-none" />

      {/* Modern Pill-Shaped Tab Header - Left Aligned */}
      <div className="flex flex-wrap items-center justify-start gap-3 p-1.5 bg-muted/60 dark:bg-muted/30 backdrop-blur-md rounded-2xl border border-border/60 max-w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('car')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 ${
            activeTab === 'car'
              ? 'bg-brand text-brand-foreground shadow-lg shadow-brand/30 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <Car className="w-4 h-4" />
          Rent a car
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('airport')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 ${
            activeTab === 'airport'
              ? 'bg-brand text-brand-foreground shadow-lg shadow-brand/30 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <Plane className="w-4 h-4" />
          Airport Transfer
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('corporate')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 ${
            activeTab === 'corporate'
              ? 'bg-brand text-brand-foreground shadow-lg shadow-brand/30 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Corporate Rental
        </button>
      </div>

      {/* Form Content */}
      <Form {...form}>
        <form onSubmit={onSubmit} className="space-y-6">
          {activeTab === 'car' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <FormField
                control={form.control}
                name="branchId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Pick-up Location
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Pick-up location"
                          >
                            <SelectValue placeholder="Select branch location" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activeBranches.map((branch) => (
                            <SelectItem key={branch.id} value={branch.id}>
                              {branch.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Pick-up Date
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 relative focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Drop-off Date
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          type="date"
                          min={field.value || todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 relative focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="vehicleTypeId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Car Type
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Car type selection"
                          >
                            <SelectValue placeholder="Any type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={ANY_TYPE}>Any vehicle class</SelectItem>
                          {vehicleTypes?.map((vehicleType) => (
                            <SelectItem key={vehicleType.id} value={vehicleType.id}>
                              {vehicleType.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Car className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}

          {activeTab === 'airport' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <FormField
                control={form.control}
                name="branchId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Airport Terminal
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Airport branch"
                          >
                            <SelectValue placeholder="Select airport branch" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activeBranches.map((branch) => (
                            <SelectItem key={branch.id} value={branch.id}>
                              {branch.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="flightNumber"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Flight Number (Optional)
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          placeholder="e.g. KQ508, BA078"
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Plane className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Pickup Date
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="vehicleTypeId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Transfer Class
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Transfer vehicle class"
                          >
                            <SelectValue placeholder="SUV or Luxury Sedan" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={ANY_TYPE}>Executive SUV / Sedan</SelectItem>
                          {vehicleTypes?.map((vt) => (
                            <SelectItem key={vt.id} value={vt.id}>
                              {vt.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Car className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}

          {activeTab === 'corporate' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Company Name
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          placeholder="Enter registered company"
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Building2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="employeeCount"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Fleet / Employees
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Employee count"
                          >
                            <SelectValue placeholder="1 - 10 vehicles" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="1-10">1 - 10 vehicles</SelectItem>
                          <SelectItem value="11-50">11 - 50 vehicles</SelectItem>
                          <SelectItem value="50+">50+ corporate fleet</SelectItem>
                        </SelectContent>
                      </Select>
                      <Users className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="branchId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Primary Branch
                    </FormLabel>
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                            aria-label="Corporate branch"
                          >
                            <SelectValue placeholder="Select primary hub" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activeBranches.map((branch) => (
                            <SelectItem key={branch.id} value={branch.id}>
                              {branch.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-foreground font-bold text-xs uppercase tracking-wider">
                      Account Start Date
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-xl text-base shadow-sm pr-12 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Briefcase className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/50">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Sparkles className="w-4 h-4 text-accent" />
              <span>
                Instant confirmation • No cancellation fees within 24h • Dual GPS protection
              </span>
            </div>

            <Button
              type="submit"
              className="h-14 px-10 rounded-full bg-brand text-brand-foreground text-base font-bold hover:bg-brand/90 shadow-xl shadow-brand/30 hover:scale-[1.02] transition-all duration-300 w-full sm:w-auto"
            >
              {activeTab === 'car' && 'Search Available Vehicles'}
              {activeTab === 'airport' && 'Book Airport Transfer'}
              {activeTab === 'corporate' && 'Request Corporate Account'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};
