'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  Upload,
  X,
  MapPin,
  Car,
  Tag,
  Calendar,
  Palette,
  Hash,
  FileText,
  Settings,
  Fuel,
  Users,
  DollarSign,
  Navigation,
  Cpu,
} from 'lucide-react';
import Image from 'next/image';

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
import { useCreateVehicle, useUpdateVehicle } from '@/hooks/useVehicles';
import { useVehicleTypes } from '@/hooks/useVehicleTypes';
import {
  vehicleSchema,
  type VehicleFormInput,
  type VehicleInput,
  type VehicleStatus,
} from '@/types/vehicle';
import { numericFieldValue } from '@/lib/utils';

export type VehicleEditData = VehicleInput & {
  id: string;
  status?: VehicleStatus;
  photos?: string[];
};

const PREFILLED_COLORS = [
  { label: 'Pearl White', value: 'White', hex: '#FFFFFF', border: '#E5E7EB' },
  { label: 'Obsidian Black', value: 'Black', hex: '#111827', border: '#111827' },
  { label: 'Metallic Silver', value: 'Silver', hex: '#9CA3AF', border: '#9CA3AF' },
  { label: 'Graphite Grey', value: 'Grey', hex: '#4B5563', border: '#4B5563' },
  { label: 'Navy Blue', value: 'Blue', hex: '#1E3A8A', border: '#1E3A8A' },
  { label: 'Ruby Red', value: 'Red', hex: '#DC2626', border: '#DC2626' },
  { label: 'Champagne Gold', value: 'Gold', hex: '#D97706', border: '#D97706' },
  { label: 'Custom Color...', value: 'CUSTOM', hex: 'transparent', border: '#CBD5E1' },
];

export const VehicleForm = ({
  initialData,
  onSuccess,
}: {
  initialData?: VehicleEditData;
  onSuccess?: () => void;
}) => {
  const { data: branchData } = useBranches();
  const { data: vehicleTypeData } = useVehicleTypes();
  const createVehicle = useCreateVehicle();
  const updateVehicle = useUpdateVehicle();

  const isEditing = Boolean(initialData?.id);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialData?.photos?.[0] ?? null);

  const initialColor = initialData?.color ?? '';
  const isPresetColor = PREFILLED_COLORS.some(
    (c) => c.value.toLowerCase() === initialColor.toLowerCase(),
  );
  const [colorMode, setColorMode] = useState<string>(
    isPresetColor || !initialColor ? initialColor || 'White' : 'CUSTOM',
  );
  const [customColor, setCustomColor] = useState<string>(
    !isPresetColor && initialColor ? initialColor : '',
  );

  const form = useForm<VehicleFormInput, unknown, VehicleInput>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      branchId: initialData?.branchId ?? '',
      vehicleTypeId: initialData?.vehicleTypeId ?? '',
      make: initialData?.make ?? '',
      model: initialData?.model ?? '',
      year: initialData?.year ?? new Date().getFullYear(),
      color: initialColor || 'White',
      plateNumber: initialData?.plateNumber ?? '',
      vin: initialData?.vin ?? '',
      transmission: initialData?.transmission ?? undefined,
      fuelType: initialData?.fuelType ?? undefined,
      fuelTankCapacityLitres: initialData?.fuelTankCapacityLitres ?? undefined,
      seatingCapacity: initialData?.seatingCapacity ?? 5,
      dailyRateOverrideGhs: initialData?.dailyRateOverrideGhs ?? undefined,
      gpsProvider: initialData?.gpsProvider ?? 'CARTRACK',
      gpsDeviceId: initialData?.gpsDeviceId ?? '',
    },
  });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      let vehicleId = initialData?.id;

      if (isEditing && vehicleId) {
        await updateVehicle.mutateAsync({ id: vehicleId, ...values });
        toast.success(`${values.make} ${values.model} updated successfully`);
      } else {
        const res = await createVehicle.mutateAsync(values);
        vehicleId = res.vehicle?.id;
        toast.success(`${values.make} ${values.model} added to the fleet`);
      }

      if (selectedPhoto && vehicleId) {
        const formData = new FormData();
        formData.append('photo', selectedPhoto);
        const photoRes = await fetch(`/api/vehicles/${vehicleId}/photos`, {
          method: 'POST',
          body: formData,
        });
        if (!photoRes.ok) {
          const errBody = await photoRes.json().catch(() => ({}));
          toast.error(
            typeof errBody.error === 'string'
              ? errBody.error
              : 'Vehicle added, but photo upload failed or storage is unconfigured',
          );
        } else {
          toast.success('Vehicle photo uploaded and optimized successfully');
        }
      }

      form.reset();
      onSuccess?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : isEditing
            ? 'Failed to update vehicle'
            : 'Failed to add vehicle',
      );
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <MapPin className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger id="vehicle-branch-id" name="branchId" className="w-full pl-9">
                      <SelectValue placeholder="Select home branch..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {branchData?.branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="vehicleTypeId"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Tag className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger
                      id="vehicle-type-id"
                      name="vehicleTypeId"
                      className="w-full pl-9"
                    >
                      <SelectValue placeholder="Select vehicle type..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {vehicleTypeData?.vehicleTypes.map((vehicleType) => (
                      <SelectItem key={vehicleType.id} value={vehicleType.id}>
                        {vehicleType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="make"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Car className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-make"
                    placeholder="Vehicle make (e.g. Toyota)"
                    className="pl-9"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="model"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Car className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-model"
                    placeholder="Vehicle model (e.g. Camry)"
                    className="pl-9"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="year"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Calendar className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-year"
                    type="number"
                    min="1900"
                    max="2100"
                    placeholder="Manufacturing year (e.g. 2025)"
                    className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    {...field}
                    value={numericFieldValue(field.value)}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <div className="space-y-2">
                <div className="relative flex items-center">
                  <Palette className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none z-10" />
                  <Select
                    value={colorMode}
                    onValueChange={(val) => {
                      setColorMode(val);
                      if (val !== 'CUSTOM') {
                        field.onChange(val);
                      } else {
                        field.onChange(customColor);
                      }
                    }}
                  >
                    <FormControl>
                      <SelectTrigger
                        id="vehicle-color-select"
                        name="colorSelect"
                        className="w-full pl-9"
                      >
                        <SelectValue placeholder="Select vehicle color..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PREFILLED_COLORS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-none shrink-0 shadow-sm"
                              style={{ backgroundColor: c.hex, border: `1px solid ${c.border}` }}
                            />
                            <span>{c.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {colorMode === 'CUSTOM' && (
                  <div className="relative flex items-center">
                    <Palette className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        id="vehicle-custom-color"
                        placeholder="Type custom color name..."
                        className="pl-9"
                        value={customColor}
                        onChange={(e) => {
                          setCustomColor(e.target.value);
                          field.onChange(e.target.value);
                        }}
                      />
                    </FormControl>
                  </div>
                )}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="plateNumber"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Hash className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-plate-number"
                    placeholder="License plate (e.g. GT 1234-24)"
                    className="pl-9"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="vin"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <FileText className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-vin"
                    placeholder="Vehicle VIN (17 characters)"
                    className="pl-9 font-mono"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="transmission"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Settings className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                  <FormControl>
                    <SelectTrigger
                      id="vehicle-transmission"
                      name="transmission"
                      className="w-full pl-9"
                    >
                      <SelectValue placeholder="Select transmission..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="AUTOMATIC">Automatic</SelectItem>
                    <SelectItem value="MANUAL">Manual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="fuelType"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Fuel className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                  <FormControl>
                    <SelectTrigger id="vehicle-fuel-type" name="fuelType" className="w-full pl-9">
                      <SelectValue placeholder="Select fuel type..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="PETROL">Petrol</SelectItem>
                    <SelectItem value="DIESEL">Diesel</SelectItem>
                    <SelectItem value="HYBRID">Hybrid</SelectItem>
                    <SelectItem value="ELECTRIC">Electric</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="fuelTankCapacityLitres"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Fuel className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-fuel-capacity"
                    type="number"
                    min="1"
                    step="0.5"
                    placeholder="Fuel tank capacity (litres, e.g. 60)"
                    className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    {...field}
                    value={numericFieldValue(field.value)}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="seatingCapacity"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Users className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-seating-capacity"
                    type="number"
                    min="1"
                    placeholder="Seating capacity (e.g. 5)"
                    className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    {...field}
                    value={numericFieldValue(field.value)}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="dailyRateOverrideGhs"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <DollarSign className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-daily-rate"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Daily rate override (GHS, optional)"
                    className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    {...field}
                    value={numericFieldValue(field.value)}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="gpsProvider"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Navigation className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger
                      id="vehicle-gps-provider"
                      name="gpsProvider"
                      className="w-full pl-9"
                    >
                      <SelectValue placeholder="Select GPS provider..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="CARTRACK">Cartrack</SelectItem>
                    <SelectItem value="TRAMIGO">Tramigo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="gpsDeviceId"
          render={({ field }) => (
            <FormItem>
              <div className="relative flex items-center">
                <Cpu className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
                <FormControl>
                  <Input
                    id="vehicle-gps-device-id"
                    placeholder="GPS device hardware ID..."
                    className="pl-9"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Vehicle Photo Upload Field */}
        <div className="sm:col-span-2 space-y-2">
          <div className="flex items-center gap-4">
            <label
              htmlFor="vehicle-photo-upload"
              className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-none cursor-pointer bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                <p className="text-xs text-muted-foreground font-medium">
                  {selectedPhoto
                    ? selectedPhoto.name
                    : 'Click to upload vehicle photo (WebP optimized)'}
                </p>
              </div>
              <input
                id="vehicle-photo-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </label>
            {photoPreview && (
              <div className="relative w-32 h-32 rounded-none overflow-hidden border border-border shrink-0 bg-muted">
                <Image src={photoPreview} alt="Vehicle preview" fill className="object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPhoto(null);
                    setPhotoPreview(null);
                  }}
                  className="absolute top-1 right-1 bg-black/60 text-white rounded-none p-1 hover:bg-black"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={createVehicle.isPending || updateVehicle.isPending}
          className="sm:col-span-2 rounded-none"
        >
          {createVehicle.isPending || updateVehicle.isPending
            ? isEditing
              ? 'Updating…'
              : 'Adding…'
            : isEditing
              ? 'Save changes'
              : 'Add vehicle'}
        </Button>
      </form>
    </Form>
  );
};
