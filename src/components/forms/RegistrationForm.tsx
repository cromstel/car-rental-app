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
  MapPin,
  Navigation,
  CreditCard,
  FileText,
  Lock,
  Building2,
  Receipt,
  Shield,
  HeartHandshake,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

import { CloudflareTurnstile } from '@/components/auth/CloudflareTurnstile';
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
  passwordConfirm: '',
  turnstileToken: '',
} as const;

const TOTAL_STEPS = 5;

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
      fieldsToValidate = ['firstName', 'lastName', 'dateOfBirth', 'phone'];
      if (accountType === 'CORPORATE') {
        fieldsToValidate.push('companyName', 'tin', 'billingContactName', 'billingContactPhone');
      }
    } else if (currentStep === 2) {
      fieldsToValidate = ['email', 'emailConfirm', 'residentialAddress', 'ghanaPostGpsCode'];
    } else if (currentStep === 3) {
      fieldsToValidate = ['idType', 'idNumber', 'licenseNumber', 'licenseExpiry'];
    } else if (currentStep === 4) {
      fieldsToValidate = [
        'emergencyContactName',
        'emergencyContactPhone',
        'emergencyContactRelation',
      ];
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
    <div className="w-full space-y-6">
      {/* Account Type Selector Dropdown */}
      <div className="space-y-2">
        <label
          htmlFor="account-type-select"
          className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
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
          <SelectTrigger id="account-type-select" className="w-full h-11">
            <SelectValue placeholder="Select Account Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="INDIVIDUAL">Individual Account</SelectItem>
            <SelectItem value="CORPORATE">Corporate Account</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Form {...tabSharedForm}>
        <form onSubmit={onSubmit} className="space-y-6">
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-muted-foreground">
              <span>
                Step {currentStep} of {TOTAL_STEPS}
              </span>
              <span>{Math.round((currentStep / TOTAL_STEPS) * 100)}% Completed</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gold transition-all duration-300 ease-out"
                style={{ width: `${(currentStep / TOTAL_STEPS) * 100}%` }}
              />
            </div>
          </div>

          {/* Step 1: Personal Information & Corporate */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <User className="w-4 h-4 text-primary" />
                <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
                  1. Personal Information
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>First Name</FormLabel>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Kwame"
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
                  control={tabSharedForm.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Last Name</FormLabel>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Mensah"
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
                <FormField
                  control={tabSharedForm.control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Date of Birth</FormLabel>
                      <div className="relative flex items-center">
                        <Calendar className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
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
                            className="pl-10 pr-10 h-11 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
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
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Phone</FormLabel>
                      <div className="relative flex items-center">
                        <Phone className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Phone (e.g. 024XXXXXXX) *"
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
              </div>

              {accountType === 'CORPORATE' && (
                <div className="space-y-4 pt-4 border-t border-border/60">
                  <div className="flex items-center gap-2 pb-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    <h4 className="font-display font-semibold text-xs text-foreground uppercase tracking-wider">
                      Corporate Profile & Billing
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={corporateForm.control}
                      name="companyName"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2 relative">
                          <FormLabel>Company Name</FormLabel>
                          <div className="relative flex items-center">
                            <Building2 className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Company Name *"
                                className="pl-10 h-11"
                                autoComplete="organization"
                                {...field}
                              />
                            </FormControl>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={corporateForm.control}
                      name="tin"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2 relative">
                          <FormLabel>GRA TIN Number</FormLabel>
                          <div className="relative flex items-center">
                            <Receipt className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="GRA TIN Number *"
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
                      control={corporateForm.control}
                      name="billingContactName"
                      render={({ field }) => (
                        <FormItem className="relative">
                          <FormLabel>Billing Contact Name</FormLabel>
                          <div className="relative flex items-center">
                            <User className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Billing Contact Name *"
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
                      control={corporateForm.control}
                      name="billingContactPhone"
                      render={({ field }) => (
                        <FormItem className="relative">
                          <FormLabel>Billing Contact Phone</FormLabel>
                          <div className="relative flex items-center">
                            <Phone className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <FormControl>
                              <Input
                                placeholder="Billing Contact Phone *"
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
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Contact & Location */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <MapPin className="w-4 h-4 text-primary" />
                <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
                  2. Contact & Location
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Email Address</FormLabel>
                      <div className="relative flex items-center">
                        <Mail className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Email Address *"
                            className="pl-10 h-11"
                            autoComplete="email"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="emailConfirm"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Confirm Email Address</FormLabel>
                      <div className="relative flex items-center">
                        <Mail className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Confirm Email Address *"
                            className="pl-10 h-11"
                            autoComplete="email"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="residentialAddress"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 relative">
                      <FormLabel>Residential Address</FormLabel>
                      <div className="relative flex items-center">
                        <MapPin className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Residential Address *"
                            className="pl-10 h-11"
                            autoComplete="street-address"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="ghanaPostGpsCode"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 relative">
                      <FormLabel>Ghana Post GPS Code</FormLabel>
                      <div className="relative flex items-center">
                        <Navigation className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            placeholder="Ghana Post GPS Code (e.g. GA-183-9092) *"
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
              </div>
            </div>
          )}

          {/* Step 3: Identity & Licensing */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <Shield className="w-4 h-4 text-primary" />
                <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
                  3. Identity & Licensing
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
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
                  control={tabSharedForm.control}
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
                  control={tabSharedForm.control}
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
                  control={tabSharedForm.control}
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
          )}

          {/* Step 4: Emergency Contact */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <HeartHandshake className="w-4 h-4 text-primary" />
                <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
                  4. Emergency Contact
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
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
                  control={tabSharedForm.control}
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
                  control={tabSharedForm.control}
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
          )}

          {/* Step 5: Account Security */}
          {currentStep === 5 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <Lock className="w-4 h-4 text-primary" />
                <h3 className="font-display font-semibold text-sm text-foreground uppercase tracking-wider">
                  5. Account Security
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={tabSharedForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Password</FormLabel>
                      <div className="relative flex items-center">
                        <Lock className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Password (min. 12 chars) *"
                            className="pl-10 h-11"
                            autoComplete="new-password"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tabSharedForm.control}
                  name="passwordConfirm"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Confirm Password</FormLabel>
                      <div className="relative flex items-center">
                        <Lock className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Confirm Password *"
                            className="pl-10 h-11"
                            autoComplete="new-password"
                            {...field}
                          />
                        </FormControl>
                      </div>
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
              </div>
              <p className="text-xs text-muted-foreground text-center pt-2">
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
          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-border/60">
            <div className="flex items-center gap-4">
              {currentStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevStep}
                  className="gap-2 px-6 h-12"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              )}
              <p className="text-sm text-muted-foreground">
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
                className="gap-2 bg-gold text-ink hover:bg-gold/90 font-semibold px-8 h-12"
              >
                Next Step <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="lg"
                disabled={registerMutation.isPending}
                className="gap-2 bg-gold text-ink hover:bg-gold/90 font-semibold px-8 h-12"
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
