'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  Calendar,
  CreditCard,
  FileText,
  HeartHandshake,
  MapPin,
  Phone,
  Shield,
  User,
} from 'lucide-react';

import { AddressFields } from '@/components/forms/AddressFields';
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
import {
  profileCompletionSchema,
  type ProfileCompletionFormInput,
  type ProfileCompletionInput,
} from '@/types/customer';

/**
 * Checkout-time profile completion — PRD §6.1.
 *
 * Registration asks for the minimum that lets a customer create an
 * account and log in (first name, last name, date of birth, phone,
 * email, password). This form collects the REST of the profile —
 * residential address, Ghana Post GPS code, ID details, driver's
 * licence, emergency contact — at booking checkout, which is where a
 * customer is actually committing to a rental and therefore actually
 * cares about getting the details right.
 *
 * **Shared with the registration form on purpose.** The field set, the
 * labels, the icons and the server-side validation all come from the
 * same sources (`addressSchema` in types/common.ts,
 * `profileCompletionSchema` in types/customer.ts) — the two forms
 * cannot drift apart, and the server route re-validates with the very
 * same Zod schema, so the client-side form is UX rather than security.
 */

type CompleteProfileFormProps = {
  /** Called once the profile has been saved on the server. */
  onComplete?: () => void;
  /** Prefill from an already-complete profile, so a returning customer
   *  is not asked to re-type what the server already knows. */
  defaultValues?: Partial<ProfileCompletionFormInput>;
};

export const CompleteProfileForm = ({ onComplete, defaultValues }: CompleteProfileFormProps) => {
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ProfileCompletionFormInput, unknown, ProfileCompletionInput>({
    resolver: zodResolver(profileCompletionSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      residentialAddress: '',
      streetAddress: '',
      postalCode: '',
      city: '',
      region: '',
      country: 'Ghana',
      ghanaPostGpsCode: '',
      idType: undefined,
      idNumber: '',
      licenseNumber: '',
      licenseIssuingAuthority: '',
      licenseExpiry: undefined,
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelation: '',
      ...defaultValues,
    } as never,
    mode: 'onTouched',
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/customers/me/complete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof body.error === 'string'
            ? body.error
            : 'Could not save your details. Please check the form and try again.',
        );
      }
      toast.success('Profile updated — you can continue with your booking.');
      onComplete?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save your details');
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        {/* Personal Details */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-2">
            <User className="w-4 h-4 text-primary" />
            <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
              Personal Information
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>First Name</FormLabel>
                  <div className="relative flex items-center">
                    <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="First Name *"
                        className="pl-10 h-11"
                        autoComplete="given-name"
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
              name="lastName"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Last Name</FormLabel>
                  <div className="relative flex items-center">
                    <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="Last Name *"
                        className="pl-10 h-11"
                        autoComplete="family-name"
                        {...field}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Residential address */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-2">
            <MapPin className="w-4 h-4 text-primary" />
            <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
              Residential Address
            </h3>
          </div>
          <AddressFields
            control={form.control}
            ghanaPostGpsCodeName={'ghanaPostGpsCode' as never}
          />
        </div>

        {/* Identity & licensing */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-2">
            <Shield className="w-4 h-4 text-primary" />
            <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
              Identity & Licensing
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="idType"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>ID Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full h-11 pl-10 relative">
                        <CreditCard className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
                        <SelectValue placeholder="Select ID Type *" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="GHANA_CARD">Ghana Card</SelectItem>
                      <SelectItem value="PASSPORT">Passport</SelectItem>
                      <SelectItem value="VOTERS_ID">Voter&apos;s ID</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="idNumber"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>ID Number</FormLabel>
                  <div className="relative flex items-center">
                    <CreditCard className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="ID Number *"
                        className="pl-10 h-11"
                        autoComplete="off"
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
              name="licenseNumber"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Driver&apos;s License Number</FormLabel>
                  <div className="relative flex items-center">
                    <FileText className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="Driver's License Number *"
                        className="pl-10 h-11"
                        autoComplete="off"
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
              name="licenseExpiry"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>License Expiry Date</FormLabel>
                  <div className="relative flex items-center">
                    <Calendar className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        type={field.value ? 'date' : 'text'}
                        placeholder="License Expiry Date *"
                        onFocus={(e) => {
                          e.currentTarget.type = 'date';
                        }}
                        onBlur={(e) => {
                          if (!e.currentTarget.value) e.currentTarget.type = 'text';
                        }}
                        className="pl-10 pr-10 h-11 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                        autoComplete="off"
                        value={
                          field.value
                            ? new Date(field.value as string | number | Date)
                                .toISOString()
                                .slice(0, 10)
                            : ''
                        }
                        onChange={(e) => field.onChange(e.target.valueAsDate ?? undefined)}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Emergency contact */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-2">
            <HeartHandshake className="w-4 h-4 text-primary" />
            <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
              Emergency Contact
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="emergencyContactName"
              render={({ field }) => (
                <FormItem className="sm:col-span-2 relative">
                  <FormLabel>Emergency Contact Name</FormLabel>
                  <div className="relative flex items-center">
                    <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="Emergency Contact Name *"
                        className="pl-10 h-11"
                        autoComplete="name"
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
              name="emergencyContactPhone"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Emergency Contact Phone</FormLabel>
                  <div className="relative flex items-center">
                    <Phone className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <FormControl>
                      <Input
                        placeholder="Emergency Contact Phone *"
                        className="pl-10 h-11"
                        autoComplete="tel"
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
              name="emergencyContactRelation"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Relationship</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full h-11 pl-10 relative">
                        <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
                        <SelectValue placeholder="Relationship *" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Spouse">Spouse</SelectItem>
                      <SelectItem value="Parent">Parent</SelectItem>
                      <SelectItem value="Sibling">Sibling</SelectItem>
                      <SelectItem value="Child">Child</SelectItem>
                      <SelectItem value="Friend">Friend</SelectItem>
                      <SelectItem value="Colleague">Colleague</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-border/60">
          <Button
            type="submit"
            disabled={isSaving}
            className="gap-2 bg-gold text-ink hover:bg-gold/90 font-semibold px-8 h-12"
          >
            {isSaving ? 'Saving…' : 'Save details & continue'}
          </Button>
        </div>
      </form>
    </Form>
  );
};
