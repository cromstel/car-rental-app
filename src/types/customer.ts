import { z } from 'zod';
import {
  addressSchema,
  dateOfBirthSchema,
  ghanaPhoneSchema,
  ghanaPostGpsCodeSchema,
  idTypeSchema,
  passwordSchema,
} from './common';

export { VerificationStatus } from '@prisma/client';

/**
 * A driver's license must not be expired — but only when one has actually
 * been supplied. Registration no longer requires the license details (they
 * are collected during booking checkout instead), so `licenseExpiry` is
 * optional here: absent means "not provided yet", which is a different
 * state from "provided and expired" and must not be rejected.
 */
const licenseNotExpired = <T extends { licenseExpiry?: Date | null }>(data: T) =>
  !data.licenseExpiry || data.licenseExpiry > new Date();
const licenseNotExpiredIssue = {
  message: "Your driver's license must not be expired",
  path: ['licenseExpiry'],
};

const baseRegistrationFields = z.object({
  firstName: z.string().min(1, 'Enter your first name'),
  lastName: z.string().min(1, 'Enter your last name'),
  dateOfBirth: dateOfBirthSchema,
  gender: z.enum(['MALE', 'FEMALE', 'PREFER_NOT_TO_SAY']).optional(),
  nationality: z.string().optional(),
  phone: ghanaPhoneSchema,
  secondaryPhone: ghanaPhoneSchema.optional(),
  email: z.string().email('Enter a valid email address'),
  emailConfirm: z.string().email('Confirm your email address'),
  residentialAddress: z.string().optional(),
  ...addressSchema.shape,
  ghanaPostGpsCode: ghanaPostGpsCodeSchema.optional(),
  idType: idTypeSchema.optional(),
  idNumber: z.string().optional(),
  licenseNumber: z.string().optional(),
  licenseIssuingAuthority: z.string().optional(),
  licenseExpiry: z.coerce.date().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: ghanaPhoneSchema.optional(),
  emergencyContactRelation: z.string().optional(),
  password: passwordSchema,
  passwordConfirm: z.string().min(1, 'Confirm your password'),
  acceptTerms: z.literal(true, 'You must accept the Terms of Service and Privacy Policy'),
  turnstileToken: z.string().min(1, 'Complete the verification challenge'),
});

// Refine emailConfirm to match email
const emailMatchRefinement = (data: { email: string; emailConfirm: string }) =>
  data.email === data.emailConfirm;
const emailMatchIssue = {
  message: 'Emails do not match',
  path: ['emailConfirm'],
};

// Refine passwordConfirm to match password
const passwordMatchRefinement = (data: { password: string; passwordConfirm: string }) =>
  data.password === data.passwordConfirm;
const passwordMatchIssue = {
  message: 'Passwords do not match',
  path: ['passwordConfirm'],
};

/** Private customer registration fields */
export const privateRegistrationFields = baseRegistrationFields
  .extend({
    accountType: z.literal('PRIVATE'),
  })
  .refine(emailMatchRefinement, emailMatchIssue)
  .refine(passwordMatchRefinement, passwordMatchIssue);

export const privateRegistrationSchema = privateRegistrationFields.refine(
  licenseNotExpired,
  licenseNotExpiredIssue,
);
export type PrivateRegistrationInput = z.infer<typeof privateRegistrationSchema>;
export type PrivateRegistrationFormInput = z.input<typeof privateRegistrationFields>;

/** Legacy aliases for mobile app compatibility */
export const individualRegistrationFields = privateRegistrationFields;
export const individualRegistrationSchema = privateRegistrationSchema;
export type IndividualRegistrationInput = PrivateRegistrationInput;
export type IndividualRegistrationFormInput = PrivateRegistrationFormInput;

/** Corporate customer registration fields */
export const corporateRegistrationFields = baseRegistrationFields
  .extend({
    accountType: z.literal('CORPORATE'),
    companyName: z.string().min(2, 'Enter the company name'),
    tin: z.string().min(6, "Enter the company's GRA Tax Identification Number"),
    billingContactName: z.string().min(2, 'Enter a billing contact name'),
    billingContactPhone: ghanaPhoneSchema,
    billingStreet: z.string().min(2, 'Enter the billing street name').optional().or(z.literal('')),
    billingPostalCode: z.string().optional().or(z.literal('')),
    billingRegion: z
      .string()
      .min(2, 'Enter the billing region or state')
      .optional()
      .or(z.literal('')),
    billingCity: z.string().min(2, 'Enter the billing city').optional().or(z.literal('')),
    billingCountry: z.string().min(2, 'Select a billing country').optional().or(z.literal('')),
  })
  .refine(emailMatchRefinement, emailMatchIssue)
  .refine(passwordMatchRefinement, passwordMatchIssue);

export const corporateRegistrationSchema = corporateRegistrationFields.refine(
  licenseNotExpired,
  licenseNotExpiredIssue,
);
export type CorporateRegistrationInput = z.infer<typeof corporateRegistrationSchema>;
export type CorporateRegistrationFormInput = z.input<typeof corporateRegistrationFields>;

export const registrationSchema = z
  .discriminatedUnion('accountType', [privateRegistrationFields, corporateRegistrationFields])
  .refine(licenseNotExpired, licenseNotExpiredIssue);
export type RegistrationInput = z.infer<typeof registrationSchema>;

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const profileCompletionFields = z.object({
  firstName: z.string().min(1, 'Enter your first name'),
  lastName: z.string().min(1, 'Enter your last name'),
  ...addressSchema.shape,
  residentialAddress: z.string().min(5, 'Enter your residential address'),
  ghanaPostGpsCode: ghanaPostGpsCodeSchema,
  idType: idTypeSchema,
  idNumber: z.string().min(3, 'Enter your ID number'),
  licenseNumber: z.string().min(3, 'Enter your driver’s licence number'),
  licenseIssuingAuthority: z.string().min(2, 'Enter licence issuing authority'),
  licenseExpiry: z.coerce.date(),
  emergencyContactName: z.string().min(2, 'Enter emergency contact name'),
  emergencyContactPhone: ghanaPhoneSchema,
  emergencyContactRelation: z.string().min(2, 'Enter relationship'),
});

export const profileCompletionSchema = profileCompletionFields.refine(
  licenseNotExpired,
  licenseNotExpiredIssue,
);

export type ProfileCompletionInput = z.infer<typeof profileCompletionSchema>;
export type ProfileCompletionFormInput = z.input<typeof profileCompletionFields>;

export const adminCustomerCreateSchema = z.object({
  firstName: z.string().min(1, 'Enter first name'),
  lastName: z.string().min(1, 'Enter last name'),
  email: z.string().email('Enter valid email'),
  phone: z.string().min(10, 'Enter valid phone number'),
  accountType: z.enum(['PRIVATE', 'CORPORATE']).default('PRIVATE'),
  dateOfBirth: z.coerce.date().optional(),
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
  residentialAddress: z.string().optional(),
  idType: z.string().optional(),
  idNumber: z.string().optional(),
  licenseNumber: z.string().optional(),
  licenseExpiry: z.coerce.date().optional(),
});
export type AdminCustomerCreateInput = z.infer<typeof adminCustomerCreateSchema>;

export const adminCustomerUpdateSchema = adminCustomerCreateSchema.partial().extend({
  blacklisted: z.boolean().optional(),
  blacklistReason: z.string().nullable().optional(),
});
export type AdminCustomerUpdateInput = z.infer<typeof adminCustomerUpdateSchema>;
