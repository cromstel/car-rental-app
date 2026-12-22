'use client';

import { useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Car, Plane, Building2, MapPin, Calendar, Users, Briefcase } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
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
    age: z.string().min(1, 'Select your age'),
    region: z.string().min(1, 'Select region'),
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

const SetActiveBranchItems = ({
  activeBranches,
}: {
  activeBranches: Array<{ id: string; name: string }>;
}) => (
  <>
    {activeBranches.map((branch) => (
      <SelectItem key={branch.id} value={branch.id}>
        {branch.name}
      </SelectItem>
    ))}
  </>
);

/**
 * Creative Booking Widget with Tabs: Rent a car, Airport Transfer, and Corporate Rental.
 * Features modern design, glassmorphic card elements, and fully functional inputs with icons.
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
      age: '25',
      region: 'Greater Accra',
      flightNumber: '',
      companyName: '',
      employeeCount: '1-10',
    },
  });

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          let detected = 'Greater Accra';
          if (latitude > 7.5) {
            detected = latitude > 10 ? 'Upper East' : 'Northern';
          } else if (longitude < -1.2) {
            detected = latitude < 5.5 ? 'Western' : 'Ashanti';
          } else if (longitude > 0.2) {
            detected = 'Volta';
          } else {
            detected = 'Greater Accra';
          }
          form.setValue('region', detected);
        },
        () => {
          form.setValue('region', 'Greater Accra');
        },
        { timeout: 10000 },
      );
    }
  }, [form]);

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

      {/* Modern Tab Header - 100% Full Width across all screen sizes with responsive wrapping/scaling */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-muted/60 dark:bg-muted/35 backdrop-blur-md rounded-none border border-border/60 w-full">
        <button
          type="button"
          onClick={() => setActiveTab('car')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-none font-bold text-xs sm:text-sm lg:text-base transition-all duration-300 w-full text-center whitespace-nowrap ${
            activeTab === 'car'
              ? 'text-black shadow-lg shadow-[#e8a33d]/30 scale-[1.01]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
          style={activeTab === 'car' ? { backgroundColor: '#e8a33d' } : undefined}
        >
          <Car className="w-4 h-4 shrink-0" />
          <span className="truncate">Rent a Car</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('airport')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-none font-bold text-xs sm:text-sm lg:text-base transition-all duration-300 w-full text-center whitespace-nowrap ${
            activeTab === 'airport'
              ? 'text-black shadow-lg shadow-[#e8a33d]/30 scale-[1.01]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
          style={activeTab === 'airport' ? { backgroundColor: '#e8a33d' } : undefined}
        >
          <Plane className="w-4 h-4 shrink-0" />
          <span className="truncate">Airport Transfer</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('corporate')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-none font-bold text-xs sm:text-sm lg:text-base transition-all duration-300 w-full text-center whitespace-nowrap ${
            activeTab === 'corporate'
              ? 'text-black shadow-lg shadow-[#e8a33d]/30 scale-[1.01]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
          style={activeTab === 'corporate' ? { backgroundColor: '#e8a33d' } : undefined}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span className="truncate">Corporate Rental</span>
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="search-branch-id"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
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
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="search-start-date"
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-12 relative focus:ring-2 focus:ring-accent/30 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="search-end-date"
                          type="date"
                          min={field.value || todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-12 relative focus:ring-2 focus:ring-accent/30 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="search-vehicle-type-id"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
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
                      <Car className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="airport-branch-id"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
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
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="airport-flight-number"
                          placeholder="e.g. KQ508, BA078"
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-4 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Plane className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="airport-start-date"
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-12 relative focus:ring-2 focus:ring-accent/30 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                          {...field}
                        />
                      </FormControl>
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="airport-vehicle-type-id"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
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
                      <Car className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="corporate-company-name"
                          placeholder="Enter registered company"
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-4 focus:ring-2 focus:ring-accent/30"
                          {...field}
                        />
                      </FormControl>
                      <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="corporate-employee-count"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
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
                      <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger
                            id="corporate-branch-id"
                            className="w-full h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 focus:ring-2 focus:ring-accent/30"
                          >
                            <SelectValue placeholder="Select primary hub" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SetActiveBranchItems activeBranches={activeBranches} />
                        </SelectContent>
                      </Select>
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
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
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="corporate-start-date"
                          type="date"
                          min={todayIso()}
                          className="h-14 bg-background/80 backdrop-blur border-border/80 rounded-none text-base shadow-sm pl-12 pr-12 relative focus:ring-2 focus:ring-accent/30 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                          {...field}
                        />
                      </FormControl>
                      <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent pointer-events-none" />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}

          <div className="pt-4 space-y-4 border-t border-border/50">
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              <FormField
                control={form.control}
                name="age"
                render={({ field }) => (
                  <FormItem className="space-y-0 w-full sm:w-auto">
                    <FormControl>
                      <div className="age-select flex items-center gap-2.5 px-3 py-3.5 w-full sm:w-auto">
                        <span className="os-text age-select__text text-sm font-bold text-foreground">
                          I am
                        </span>
                        <div
                          data-v-7654ac2c=""
                          className="os-select age-select__select relative flex items-center flex-1 sm:flex-initial"
                          data-test-id="age-select"
                        >
                          <select
                            data-v-7654ac2c=""
                            id="age-select-id"
                            aria-label="select"
                            data-test-id="os-select"
                            className="os-select__select appearance-none bg-transparent border-0 px-2 py-1.5 pr-8 text-sm font-bold text-foreground focus:outline-none focus:ring-0 cursor-pointer w-full"
                            {...field}
                          >
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-20"
                              value="20"
                              className="bg-background text-foreground"
                            >
                              20
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-21"
                              value="21"
                              className="bg-background text-foreground"
                            >
                              21
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-22"
                              value="22"
                              className="bg-background text-foreground"
                            >
                              22
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-23"
                              value="23"
                              className="bg-background text-foreground"
                            >
                              23
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-24"
                              value="24"
                              className="bg-background text-foreground"
                            >
                              24
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-25"
                              value="25"
                              className="bg-background text-foreground"
                            >
                              25
                            </option>
                            <option
                              data-v-7654ac2c=""
                              data-test-id="age-select-id-26"
                              value="26+"
                              className="bg-background text-foreground"
                            >
                              26+
                            </option>
                          </select>
                          <div
                            data-v-7654ac2c=""
                            data-test-id="os-icon"
                            className="os-icon pointer-events-none absolute right-1 flex items-center justify-center text-[#e8a33d]"
                            style={{ width: '20px', height: '20px' }}
                          >
                            <svg
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              xmlns="http://www.w3.org/2000/svg"
                              data-test-id="os-icon-svg"
                              aria-hidden="true"
                              className="os-icon__svg text-[#e8a33d]"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="region"
                render={({ field }) => (
                  <FormItem className="space-y-0 w-full sm:w-auto">
                    <FormControl>
                      <div className="region-select flex items-center gap-2.5 px-3 py-2 w-full sm:w-auto">
                        <span className="os-text region-select__text text-sm font-bold text-foreground">
                          I live in
                        </span>
                        <div
                          data-v-7654ac2c=""
                          className="os-select region-select__select relative flex items-center flex-1 sm:flex-initial"
                          data-test-id="region-select"
                        >
                          <select
                            data-v-7654ac2c=""
                            id="region-select-id"
                            aria-label="region select"
                            data-test-id="os-region-select"
                            className="os-select__select appearance-none bg-transparent border-0 px-2 py-1.5 pr-8 text-sm font-bold text-foreground focus:outline-none focus:ring-0 cursor-pointer w-full"
                            {...field}
                          >
                            <option value="Ahafo" className="bg-background text-foreground">
                              Ahafo
                            </option>
                            <option value="Ashanti" className="bg-background text-foreground">
                              Ashanti
                            </option>
                            <option value="Bono" className="bg-background text-foreground">
                              Bono
                            </option>
                            <option value="Bono East" className="bg-background text-foreground">
                              Bono East
                            </option>
                            <option value="Central" className="bg-background text-foreground">
                              Central
                            </option>
                            <option value="Eastern" className="bg-background text-foreground">
                              Eastern
                            </option>
                            <option value="Greater Accra" className="bg-background text-foreground">
                              Greater Accra
                            </option>
                            <option value="North East" className="bg-background text-foreground">
                              North East
                            </option>
                            <option value="Northern" className="bg-background text-foreground">
                              Northern
                            </option>
                            <option value="Oti" className="bg-background text-foreground">
                              Oti
                            </option>
                            <option value="Savannah" className="bg-background text-foreground">
                              Savannah
                            </option>
                            <option value="Upper East" className="bg-background text-foreground">
                              Upper East
                            </option>
                            <option value="Upper West" className="bg-background text-foreground">
                              Upper West
                            </option>
                            <option value="Volta" className="bg-background text-foreground">
                              Volta
                            </option>
                            <option value="Western" className="bg-background text-foreground">
                              Western
                            </option>
                            <option value="Western North" className="bg-background text-foreground">
                              Western North
                            </option>
                          </select>
                          <div
                            data-v-7654ac2c=""
                            data-test-id="os-icon-region"
                            className="os-icon pointer-events-none absolute right-1 flex items-center justify-center text-[#e8a33d]"
                            style={{ width: '20px', height: '20px' }}
                          >
                            <svg
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              xmlns="http://www.w3.org/2000/svg"
                              data-test-id="os-icon-svg"
                              aria-hidden="true"
                              className="os-icon__svg text-[#e8a33d]"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="h-14 px-8 rounded-none bg-black text-white text-base font-bold hover:bg-black/90 shadow-xl shadow-black/30 hover:scale-[1.02] transition-all duration-300 w-full sm:w-auto ml-auto"
              >
                {activeTab === 'car' && 'Search Available Vehicles'}
                {activeTab === 'airport' && 'Book Airport Transfer'}
                {activeTab === 'corporate' && 'Request Corporate Account'}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
};
