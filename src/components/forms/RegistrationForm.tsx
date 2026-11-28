'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { CloudflareTurnstile } from '@/components/auth/CloudflareTurnstile';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRegisterCustomer } from '@/hooks/useRegisterCustomer';
import { cn } from '@/lib/utils';
import {
  corporateRegistrationFields,
  individualRegistrationFields,
  type CorporateRegistrationFormInput,
  type CorporateRegistrationInput,
  type IndividualRegistrationFormInput,
  type IndividualRegistrationInput,
} from '@/types/customer';

/**
 * Registration — PRD §6.1. Individual and Corporate share almost every
 * field (the driver is verified the same way either way; the company is
 * verified separately, §6.6) — this renders as two tab-switched forms
 * built from the same base fields plus each account type's extras.
 */

const sharedFieldDefaults = {
  fullName: '',
  gender: undefined,
  nationality: '',
  phone: '',
  secondaryPhone: '',
  email: '',
  residentialAddress: '',
  city: '',
  region: '',
  ghanaPostGpsCode: '',
  idNumber: '',
  licenseNumber: '',
  licenseIssuingAuthority: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  password: '',
  turnstileToken: '',
} as const;

export const RegistrationForm = () => {
  const router = useRouter();
  const [accountType, setAccountType] = useState<'INDIVIDUAL' | 'CORPORATE'>('INDIVIDUAL');
  const registerMutation = useRegisterCustomer();

  // Three generics: form field values are each schema's *input* shape
  // (`dateOfBirth`/`licenseExpiry` as `unknown`, pre-coercion), submit
  // handler output is its *output* shape (`Date`, post-coercion) — see
  // IndividualRegistrationFormInput's comment in types/customer.ts.
  const individualForm = useForm<
    IndividualRegistrationFormInput,
    unknown,
    IndividualRegistrationInput
  >({
    resolver: zodResolver(individualRegistrationFields),
    defaultValues: { accountType: 'INDIVIDUAL', ...sharedFieldDefaults } as never,
  });

  const corporateForm = useForm<
    CorporateRegistrationFormInput,
    unknown,
    CorporateRegistrationInput
  >({
    resolver: zodResolver(corporateRegistrationFields),
    defaultValues: {
      accountType: 'CORPORATE',
      ...sharedFieldDefaults,
      companyName: '',
      tin: '',
      billingContactName: '',
      billingContactPhone: '',
    } as never,
  });

  const activeForm = accountType === 'INDIVIDUAL' ? individualForm : corporateForm;

  const onSubmit = (activeForm as any).handleSubmit(async (values) => {
    try {
      await registerMutation.mutateAsync(
        values as IndividualRegistrationInput | CorporateRegistrationInput,
      );
      toast.success('Account created — check your email to verify your address.');
      router.push('/verify');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Registration failed');
    }
  });

  return (
    <Tabs
      value={accountType}
      onValueChange={(value) => setAccountType(value as 'INDIVIDUAL' | 'CORPORATE')}
      className="w-full max-w-2xl"
    >
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="INDIVIDUAL">Individual</TabsTrigger>
        <TabsTrigger value="CORPORATE">Corporate</TabsTrigger>
      </TabsList>

      {(['INDIVIDUAL', 'CORPORATE'] as const).map((tab) => {
        // Both tabs' content stay mounted (Tabs hides the inactive one via
        // CSS rather than unmounting it), so each must render bound to ITS
        // OWN form (individualForm for the Individual panel, corporateForm
        // for the Corporate one) — not just whichever is `accountType`-
        // active. `individualForm`/`corporateForm` are each independently,
        // correctly typed (see the comment where they're declared), but
        // that makes a form picked by `tab` a union of two `UseFormReturn`s
        // parameterized over different field-values types. TypeScript can
        // call a union of methods (bivariant parameter checking) but not
        // assign a union of plain *properties* like `.control` to one
        // concrete `Control<T>` type. The shared `FormField`s below only
        // ever read/write fields both schemas have (everything except the
        // Corporate-only company/TIN/billing fields, bound to
        // `corporateForm.control` directly further down), so it's safe to
        // view `.control` through that shared shape here.
        type SharedFieldValues = Omit<IndividualRegistrationFormInput, 'accountType'>;
        const tabForm = tab === 'INDIVIDUAL' ? individualForm : corporateForm;
        const tabSharedForm = tabForm as unknown as UseFormReturn<SharedFieldValues>;

        return (
          <TabsContent key={tab} value={tab} className="mt-6">
            <Form {...tabSharedForm}>
              <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {tab === 'CORPORATE' && (
                  <>
                    <FormField
                      control={corporateForm.control}
                      name="companyName"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Company name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="tin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>GRA Tax Identification Number</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="billingContactName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Billing contact name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="billingContactPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Billing contact phone</FormLabel>
                          <FormControl>
                            <Input placeholder="024XXXXXXX" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                <FormField
                  control={tabSharedForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>
                        {tab === 'CORPORATE' ? 'Driver full name' : 'Full legal name'}
                      </FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of birth</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={
                            field.value
                              ? // `field.value` is `unknown` here — these two
                                // fields are `z.coerce.date()`, so the form's
                                // pre-submit field-values type (see
                                // IndividualRegistrationFormInput) can't say
                                // more than that until Zod actually coerces it.
                                new Date(field.value as string | number | Date)
                                  .toISOString()
                                  .slice(0, 10)
                              : ''
                          }
                          onChange={(e) => field.onChange(e.target.valueAsDate ?? undefined)}
                        />
                      </FormControl>
                      <FormDescription>Must be 20 or older (PRD §6.1)</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="024XXXXXXX" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="residentialAddress"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Residential address</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="ghanaPostGpsCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ghana Post GPS code</FormLabel>
                      <FormControl>
                        <Input placeholder="GA-183-9092" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="idType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select ID type" />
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
                  control={tabSharedForm.control}
                  name="idNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID number</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="licenseNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Driver&apos;s license number</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="licenseExpiry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>License expiry</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={
                            field.value
                              ? // `field.value` is `unknown` here — these two
                                // fields are `z.coerce.date()`, so the form's
                                // pre-submit field-values type (see
                                // IndividualRegistrationFormInput) can't say
                                // more than that until Zod actually coerces it.
                                new Date(field.value as string | number | Date)
                                  .toISOString()
                                  .slice(0, 10)
                              : ''
                          }
                          onChange={(e) => field.onChange(e.target.valueAsDate ?? undefined)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="emergencyContactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Emergency contact name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="emergencyContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Emergency contact phone</FormLabel>
                      <FormControl>
                        <Input placeholder="024XXXXXXX" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="emergencyContactRelation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Relationship</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Spouse" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} />
                      </FormControl>
                      <FormDescription>At least 12 characters.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={tabSharedForm.control}
                  name="turnstileToken"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <CloudflareTurnstile onVerify={(token) => field.onChange(token)} />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  size="lg"
                  disabled={registerMutation.isPending}
                  className={cn('sm:col-span-2')}
                >
                  {registerMutation.isPending ? 'Creating account…' : 'Create account'}
                </Button>
              </form>
            </Form>
          </TabsContent>
        );
      })}
    </Tabs>
  );
};
