'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  User,
  Calendar,
  Phone,
  Mail,
  Lock,
  Building2,
  Receipt,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

import { CloudflareTurnstile } from '@/components/auth/CloudflareTurnstile';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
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
import { useRegisterCustomer } from '@/hooks/useRegisterCustomer';
import {
  corporateRegistrationFields,
  individualRegistrationFields,
  type CorporateRegistrationFormInput,
  type CorporateRegistrationInput,
  type IndividualRegistrationFormInput,
  type IndividualRegistrationInput,
} from '@/types/customer';

const sharedFieldDefaults = {
  firstName: '',
  lastName: '',
  gender: undefined,
  nationality: '',
  phone: '',
  secondaryPhone: '',
  email: '',
  emailConfirm: '',
  residentialAddress: '',
  streetAddress: '',
  postalCode: '',
  city: '',
  region: '',
  country: 'Ghana',
  ghanaPostGpsCode: '',
  idNumber: '',
  licenseNumber: '',
  licenseIssuingAuthority: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  password: '',
  passwordConfirm: '',
  turnstileToken: '',
} as const;

const TOTAL_STEPS = 2;

export const RegistrationForm = () => {
  const router = useRouter();
  const [accountType, setAccountType] = useState<'INDIVIDUAL' | 'CORPORATE'>('INDIVIDUAL');
  const [currentStep, setCurrentStep] = useState(1);
  const registerMutation = useRegisterCustomer();

  const individualForm = useForm<
    IndividualRegistrationFormInput,
    unknown,
    IndividualRegistrationInput
  >({
    resolver: zodResolver(individualRegistrationFields),
    defaultValues: { accountType: 'INDIVIDUAL', ...sharedFieldDefaults } as never,
    mode: 'onTouched',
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
    mode: 'onTouched',
  });

  const activeForm = accountType === 'INDIVIDUAL' ? individualForm : corporateForm;
  type SharedFieldValues = Omit<IndividualRegistrationFormInput, 'accountType'>;
  const tabForm = accountType === 'INDIVIDUAL' ? individualForm : corporateForm;
  const tabSharedForm = tabForm as unknown as UseFormReturn<SharedFieldValues>;

  const handleNextStep = async () => {
    let fieldsToValidate: string[] = [];
    if (currentStep === 1) {
      fieldsToValidate = ['firstName', 'lastName', 'dateOfBirth', 'phone', 'email', 'emailConfirm'];
      if (accountType === 'CORPORATE') {
        fieldsToValidate.push('companyName', 'tin', 'billingContactName', 'billingContactPhone');
      }
    }

    const isValid = await activeForm.trigger(fieldsToValidate as never);
    if (isValid) {
      setCurrentStep((prev) => Math.min(prev + 1, TOTAL_STEPS));
    } else {
      toast.error('Please fill in all required fields correctly before proceeding.');
    }
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const onSubmit = activeForm.handleSubmit(
    async (values: IndividualRegistrationFormInput | CorporateRegistrationFormInput) => {
      try {
        await registerMutation.mutateAsync(
          values as IndividualRegistrationInput | CorporateRegistrationInput,
        );
        toast.success('Account created — check your email to verify your address.');
        router.push('/verify');
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Registration failed');
      }
    },
  );

  return (
    <div className="w-full space-y-4">
      {/* Account Type Selector Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="account-type-select"
          className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
        >
          Account Type
        </label>
        <Select
          value={accountType}
          onValueChange={(value) => {
            setAccountType(value as 'INDIVIDUAL' | 'CORPORATE');
            setCurrentStep(1);
          }}
        >
          <SelectTrigger id="account-type-select" className="w-full h-9 text-sm">
            <SelectValue placeholder="Select Account Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="INDIVIDUAL">Individual Account</SelectItem>
            <SelectItem value="CORPORATE">Corporate Account</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Form {...tabSharedForm}>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-muted-foreground">
              <span>
                Step {currentStep} of {TOTAL_STEPS}
              </span>
              <span>{Math.round((currentStep / TOTAL_STEPS) * 100)}% Completed</span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gold transition-all duration-300 ease-out"
                style={{ width: `${(currentStep / TOTAL_STEPS) * 100}%` }}
              />
            </div>
          </div>

          {/* Step 1: Personal Information & Contact */}
          {currentStep === 1 && (
            <div className="space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                <User className="w-3.5 h-3.5 text-primary" />
                <h3 className="font-display font-semibold text-xs text-foreground uppercase tracking-wider">
                  1. Personal & Contact Information
                </h3>
              </div>
              <p className="text-[11px] text-muted-foreground leading-tight">
                Create your account in under a minute. Address and licensing details are collected securely later during booking checkout.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">First Name</FormLabel>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Kwame"
                            className="pl-9 h-9 text-sm"
                            autoComplete="given-name"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Last Name</FormLabel>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Mensah"
                            className="pl-9 h-9 text-sm"
                            autoComplete="family-name"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Date of Birth</FormLabel>
                      <div className="relative flex items-center">
                        <Calendar className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type={field.value ? 'date' : 'text'}
                            placeholder="Date of Birth *"
                            onFocus={(e) => {
                              e.currentTarget.type = 'date';
                            }}
                            onBlur={(e) => {
                              if (!e.currentTarget.value) e.currentTarget.type = 'text';
                            }}
                            className="pl-9 pr-9 h-9 text-sm [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                            autoComplete="bday"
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
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Phone</FormLabel>
                      <div className="relative flex items-center">
                        <Phone className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Phone (e.g. 024XXXXXXX) *"
                            className="pl-9 h-9 text-sm"
                            autoComplete="tel"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Email Address</FormLabel>
                      <div className="relative flex items-center">
                        <Mail className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Email Address *"
                            className="pl-9 h-9 text-sm"
                            autoComplete="email"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="emailConfirm"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Confirm Email Address</FormLabel>
                      <div className="relative flex items-center">
                        <Mail className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Confirm Email Address *"
                            className="pl-9 h-9 text-sm"
                            autoComplete="email"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
              </div>

              {accountType === 'CORPORATE' && (
                <div className="space-y-3 pt-3 border-t border-border/60">
                  <div className="flex items-center gap-2 pb-1">
                    <Building2 className="w-3.5 h-3.5 text-primary" />
                    <h4 className="font-display font-semibold text-[11px] text-foreground uppercase tracking-wider">
                      Corporate Profile & Billing
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField
                      control={corporateForm.control}
                      name="companyName"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2 relative space-y-1">
                          <FormLabel className="text-xs">Company Name</FormLabel>
                          <div className="relative flex items-center">
                            <Building2 className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Company Name *"
                                className="pl-9 h-9 text-sm"
                                autoComplete="organization"
                                {...field}
                              />
                            </FormControl>
                          </div>
                          <FormMessage className="text-[10px]" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="tin"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2 relative space-y-1">
                          <FormLabel className="text-xs">GRA TIN Number</FormLabel>
                          <div className="relative flex items-center">
                            <Receipt className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="GRA TIN Number *"
                                className="pl-9 h-9 text-sm"
                                autoComplete="off"
                                {...field}
                              />
                            </FormControl>
                          </div>
                          <FormMessage className="text-[10px]" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="billingContactName"
                      render={({ field }) => (
                        <FormItem className="relative space-y-1">
                          <FormLabel className="text-xs">Billing Contact Name</FormLabel>
                          <div className="relative flex items-center">
                            <User className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Billing Contact Name *"
                                className="pl-9 h-9 text-sm"
                                autoComplete="name"
                                {...field}
                              />
                            </FormControl>
                          </div>
                          <FormMessage className="text-[10px]" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="billingContactPhone"
                      render={({ field }) => (
                        <FormItem className="relative space-y-1">
                          <FormLabel className="text-xs">Billing Contact Phone</FormLabel>
                          <div className="relative flex items-center">
                            <Phone className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Billing Contact Phone *"
                                className="pl-9 h-9 text-sm"
                                autoComplete="tel"
                                {...field}
                              />
                            </FormControl>
                          </div>
                          <FormMessage className="text-[10px]" />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Account Security */}
          {currentStep === 2 && (
            <div className="space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                <Lock className="w-3.5 h-3.5 text-primary" />
                <h3 className="font-display font-semibold text-xs text-foreground uppercase tracking-wider">
                  2. Account Security
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="relative sm:col-span-2 space-y-1">
                      <FormLabel className="text-xs">Password</FormLabel>
                      <div className="relative flex items-center">
                        <Lock className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Password (min. 12 chars) *"
                            className="pl-9 h-9 text-sm"
                            autoComplete="new-password"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <PasswordStrengthMeter password={field.value} />
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="passwordConfirm"
                  render={({ field }) => (
                    <FormItem className="relative space-y-1">
                      <FormLabel className="text-xs">Confirm Password</FormLabel>
                      <div className="relative flex items-center">
                        <Lock className="absolute left-3.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Confirm Password *"
                            className="pl-9 h-9 text-sm"
                            autoComplete="new-password"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="turnstileToken"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 space-y-1">
                      <CloudflareTurnstile onVerify={(token) => field.onChange(token)} />
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
              </div>
              <p className="text-[11px] text-muted-foreground text-center pt-1">
                By creating an account, you agree to our{' '}
                <Link
                  href="/terms"
                  target="_blank"
                  className="text-primary underline hover:underline font-medium"
                >
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="text-primary underline hover:underline font-medium"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border/60">
            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevStep}
                  className="gap-1.5 px-4 h-9 text-sm"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Already have an account?{' '}
                <Link
                  href="/auth/login"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Log in
                </Link>
              </p>
            </div>

            {currentStep < TOTAL_STEPS ? (
              <Button
                type="button"
                onClick={handleNextStep}
                className="gap-1.5 bg-gold text-ink hover:bg-gold/90 font-semibold px-6 h-9 text-sm"
              >
                Next Step <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={registerMutation.isPending}
                className="gap-1.5 bg-gold text-ink hover:bg-gold/90 font-semibold px-6 h-9 text-sm"
              >
                {registerMutation.isPending ? 'Creating account…' : 'Create Account'}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
};
