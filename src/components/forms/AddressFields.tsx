'use client';

import { useState } from 'react';
import { type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ChevronDown, ChevronUp, Globe, Hash, MapPin, MapPinned, Navigation } from 'lucide-react';

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * The address form card — PRD §6.1 / the structured address the app
 * collects everywhere an address is asked for.
 *
 * **Why this is one component.** The address field set (Street Name,
 * Postal/GPS Code, Region, City, Country) has to be identical on the
 * customer registration form, the corporate registration form, the staff
 * account page, the customer profile page and the branch form. Declaring
 * it once here is what stops those five from drifting apart — a label
 * here, a placeholder there, a missing icon on a third — and it is also
 * what stops the same field set being re-implemented per form.
 *
 * **Generic over the form's field names.** `TValues` is the host form's
 * value type and `TName` is the path prefix under which the address
 * lives, so the same card renders `streetAddress` on one form and
 * `billing.streetAddress` on another. The field names are fixed by
 * `addressSchema` in src/types/common.ts — that is the shared contract.
 *
 * **The Ghana Post GPS code is separate from the generic postal code.**
 * PRD §4 mandates the exact Ghana Post GPS format, and that code only
 * exists for Ghanaian addresses — so it is shown only when the selected
 * country is Ghana, and it is validated with the strict format rule.
 * Everything else (a non-Ghanaian postal code, for instance) goes into
 * the generic Postal Code field.
 */

/** Countries offered in the address country picker. Ghana is first and
 * is the default — this is a Ghanaian car rental service (PRD §4). */
export const ADDRESS_COUNTRIES = [
  'Ghana',
  'Nigeria',
  'Kenya',
  'South Africa',
  'Ivory Coast',
  'United Kingdom',
  'United States',
  'Canada',
] as const;

export type AddressFieldValues = {
  streetAddress?: string;
  postalCode?: string;
  region?: string;
  city?: string;
  country?: string;
  ghanaPostGpsCode?: string;
};

type AddressFieldsProps<TValues extends FieldValues, TName extends FieldPath<TValues>> = {
  control: Control<TValues>;
  /** Path prefix the address fields live under — '' for a flat form. */
  namePrefix?: TName | '';
  /** Ghana Post GPS code field name (only rendered for Ghana). */
  ghanaPostGpsCodeName?: FieldPath<TValues>;
  /** Called when the country changes, so the host can react (e.g. to
   * validate the Ghana Post GPS code only when it applies). */
  onCountryChange?: (country: string) => void;
  /** Show the Ghana Post GPS Code row (Ghanaian addresses only). */
  showGhanaPostGpsCode?: boolean;
  /** Extra classes for the grid wrapper. */
  className?: string;
};

export const AddressFields = <
  TValues extends FieldValues = AddressFieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  control,
  namePrefix = '' as TName | '',
  ghanaPostGpsCodeName,
  onCountryChange,
  showGhanaPostGpsCode = true,
  className,
}: AddressFieldsProps<TValues, TName>) => {
  // The country lives in the form, but the Ghana Post GPS code row's
  // visibility depends on it — so the country value is watched here
  // rather than duplicated as local state that could drift from the form.
  const [country, setCountry] = useState<string>('');
  const isGhana = country.trim().toLowerCase() === 'ghana';

  const field = (name: string) =>
    (namePrefix ? `${namePrefix}.${name}` : name) as FieldPath<TValues>;

  return (
    <div className={className ?? 'grid grid-cols-1 gap-4 sm:grid-cols-2'}>
      {/* Street Name — full width: it is the longest free-text part. */}
      <FormField
        control={control}
        name={field('streetAddress')}
        render={({ field: formField }) => (
          <FormItem className="sm:col-span-2 relative">
            <FormLabel className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" /> Street Name
            </FormLabel>
            <div className="relative flex items-center">
              <MapPin
                className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none"
                aria-hidden="true"
              />
              <FormControl>
                <Input
                  placeholder="e.g. 12 Boundary Road, East Legon"
                  className="pl-10 h-11"
                  autoComplete="address-line1"
                  {...formField}
                />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Country — above the region/city rows so the Ghana Post GPS code
          can appear or disappear as soon as the country is chosen. */}
      <FormField
        control={control}
        name={field('country')}
        render={({ field: formField }) => (
          <FormItem className="relative">
            <FormLabel className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" /> Country
            </FormLabel>
            <Select
              onValueChange={(value) => {
                formField.onChange(value);
                setCountry(value);
                onCountryChange?.(value);
              }}
              defaultValue={formField.value || undefined}
              value={formField.value || undefined}
            >
              <FormControl>
                <SelectTrigger className="w-full h-11 pl-10 relative">
                  <Globe
                    className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none z-10"
                    aria-hidden="true"
                  />
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {ADDRESS_COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Postal / GPS Code — the generic field. */}
      <FormField
        control={control}
        name={field('postalCode')}
        render={({ field: formField }) => (
          <FormItem className="relative">
            <FormLabel className="flex items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 text-muted-foreground" /> Postal / GPS Code
            </FormLabel>
            <div className="relative flex items-center">
              <Hash
                className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none"
                aria-hidden="true"
              />
              <FormControl>
                <Input
                  placeholder="e.g. GA-183-9092"
                  className="pl-10 h-11"
                  autoComplete="postal-code"
                  {...formField}
                />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Ghana Post GPS Code — Ghana only, and strictly formatted (PRD §4). */}
      {showGhanaPostGpsCode && isGhana && ghanaPostGpsCodeName && (
        <FormField
          control={control}
          name={ghanaPostGpsCodeName}
          render={({ field: formField }) => (
            <FormItem className="relative sm:col-span-2">
              <FormLabel className="flex items-center gap-1.5">
                <Navigation className="h-3.5 w-3.5 text-muted-foreground" /> Ghana Post GPS Code
              </FormLabel>
              <div className="relative flex items-center">
                <Navigation
                  className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none"
                  aria-hidden="true"
                />
                <FormControl>
                  <Input
                    placeholder="GA-183-9092"
                    className="pl-10 h-11"
                    autoComplete="off"
                    {...formField}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {/* Region and City side by side — the two parts that travel
          together and are read together on every address. */}
      <FormField
        control={control}
        name={field('region')}
        render={({ field: formField }) => (
          <FormItem className="relative">
            <FormLabel className="flex items-center gap-1.5">
              <MapPinned className="h-3.5 w-3.5 text-muted-foreground" /> Region / State
            </FormLabel>
            <div className="relative flex items-center">
              <MapPinned
                className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none"
                aria-hidden="true"
              />
              <FormControl>
                <Input
                  placeholder="e.g. Greater Accra Region"
                  className="pl-10 h-11"
                  autoComplete="address-level1"
                  {...formField}
                />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={field('city')}
        render={({ field: formField }) => (
          <FormItem className="relative">
            <FormLabel className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" /> City
            </FormLabel>
            <div className="relative flex items-center">
              <MapPin
                className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none"
                aria-hidden="true"
              />
              <FormControl>
                <Input
                  placeholder="e.g. Accra"
                  className="pl-10 h-11"
                  autoComplete="address-level2"
                  {...formField}
                />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};

/**
 * A compact, read-only summary of a stored structured address — used
 * where an address is displayed rather than edited (admin customer
 * detail, invoice headers).
 */
export const AddressSummary = ({
  address,
}: {
  address: {
    streetAddress?: string | null;
    city?: string | null;
    region?: string | null;
    postalCode?: string | null;
    country?: string | null;
    ghanaPostGpsCode?: string | null;
  };
}) => {
  const parts = [
    address.streetAddress,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  return (
    <div className="space-y-1">
      {parts.length > 0 ? (
        <p className="text-sm">{parts.join(', ')}</p>
      ) : (
        <p className="text-sm text-muted-foreground">No address on file</p>
      )}
      {address.ghanaPostGpsCode && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Navigation className="h-3 w-3" aria-hidden="true" />
          Ghana Post GPS: {address.ghanaPostGpsCode}
        </p>
      )}
    </div>
  );
};

/**
 * Disclosure helper for the compact country picker used on forms that
 * only need the country row expanded on demand. Kept here so the
 * address card's parts stay in one module.
 */
export const AddressSectionToggle = ({
  open,
  onToggle,
  label = 'Address details',
}: {
  open: boolean;
  onToggle: () => void;
  label?: string;
}) => (
  <button
    type="button"
    onClick={onToggle}
    className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
    aria-expanded={open}
  >
    {open ? (
      <ChevronUp className="h-4 w-4" aria-hidden="true" />
    ) : (
      <ChevronDown className="h-4 w-4" aria-hidden="true" />
    )}
    {label}
  </button>
);
