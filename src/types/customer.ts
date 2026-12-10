import { z } from 'zod';
import {
  addressSchema,
  dateOfBirthSchema,
  ghanaPhoneSchema,
  ghanaPostGpsCodeSchema,
  idTypeSchema,
  passwordSchema,
} from './common';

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
  // Zod's `.refine()` second argument wants a mutable `PropertyKey[]` — `as
  // const` here would make it `readonly ["licenseExpiry"]`, which doesn't
  // satisfy that type even though the array is never actually mutated.
  path: ['licenseExpiry'],
};

// Fields shared by both account types (PRD §6.1) — a plain object schema
// (no refinements) so it can still be used as a discriminatedUnion member
// below; z.discriminatedUnion needs each branch to be a bare ZodObject to
// read the discriminant key, so the licenseExpiry refine is applied
// afterward at the union level instead of on each branch.
// Fields shared by both account types (PRD §6.1) — a plain object schema
// (no refinements) so it can still be used as a discriminatedUnion member
// below; z.discriminatedUnion needs each branch to be a bare ZodObject to
// read the discriminant key, so the licenseExpiry refine is applied
// afterward at the union level instead of on each branch.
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
  turnstileToken: z.string().min(1, 'Complete the verification challenge'),
});

// Refine emailConfirm to match email
baseRegistrationFields.refine((data) => data.email === data.emailConfirm, {
  message: 'Emails do not match',
  path: ['emailConfirm'],
});

// Refine passwordConfirm to match password
baseRegistrationFields.refine((data) => data.password === data.passwordConfirm, {
  message: 'Passwords do not match',
  path: ['passwordConfirm'],
});

/** Individual customer registration fields — PRD §6.1 (plain object; see
 * `individualRegistrationSchema` below for the refined, form-ready version). */
export const individualRegistrationFields = baseRegistrationFields.extend({
  accountType: z.literal('INDIVIDUAL'),
});
export const individualRegistrationSchema = individualRegistrationFields.refine(
  licenseNotExpired,
  licenseNotExpiredIssue,
);
export type IndividualRegistrationInput = z.infer<typeof individualRegistrationSchema>;
// `dateOfBirth`/`licenseExpiry` use `z.coerce.date()`, so the schema's input
// shape (what a form's raw, pre-submit field values look like — `unknown`
// for those two fields) differs from its output shape (`Date`, guaranteed
// after coercion — `IndividualRegistrationInput` above). `useForm`'s
// field-values generic needs the input shape; see RegistrationForm.tsx.
export type IndividualRegistrationFormInput = z.input<typeof individualRegistrationFields>;

/** Corporate customer registration fields — PRD §6.1, §6.6. The company
 * itself is verified via TIN/Finance approval; the driver named here still
 * completes full individual KYC — the company is verified separately, not
 * instead. */
export const corporateRegistrationFields = baseRegistrationFields.extend({
  accountType: z.literal('CORPORATE'),
  companyName: z.string().min(2, 'Enter the company name'),
  tin: z.string().min(6, "Enter the company's GRA Tax Identification Number"),
  billingContactName: z.string().min(2, 'Enter a billing contact name'),
  billingContactPhone: ghanaPhoneSchema,
  // Structured billing address — the invoice has to be deliverable to a
  // physical location, so this is a separate set of parts from the
  // driver's residential address above. Same shared shape, prefixed
  // with `billing` so one form card can render both.
  billingStreet: z.string().min(2, 'Enter the billing street name').optional().or(z.literal('')),
  billingPostalCode: z.string().optional().or(z.literal('')),
  billingRegion: z.string().min(2, 'Enter the billing region or state').optional().or(z.literal('')),
  billingCity: z.string().min(2, 'Enter the billing city').optional().or(z.literal('')),
  billingCountry: z.string().min(2, 'Select a billing country').optional().or(z.literal('')),
});
export const corporateRegistrationSchema = corporateRegistrationFields.refine(
  licenseNotExpired,
  licenseNotExpiredIssue,
);
export type CorporateRegistrationInput = z.infer<typeof corporateRegistrationSchema>;
// See IndividualRegistrationFormInput's comment above — same input/output
// split, same reason.
export type CorporateRegistrationFormInput = z.input<typeof corporateRegistrationFields>;

export const registrationSchema = z
  .discriminatedUnion('accountType', [individualRegistrationFields, corporateRegistrationFields])
  .refine(licenseNotExpired, licenseNotExpiredIssue);
export type RegistrationInput = z.infer<typeof registrationSchema>;

/**
 * Checkout-time profile completion — PRD §6.1.
 *
 * Registration deliberately asks for the minimum that lets a customer
 * create an account and log in (first name, last name, date of birth,
 * phone, email, password). The address, Ghana Post GPS code, ID details
 * and driver's licence are collected LATER, at booking checkout, by this
 * schema — they are all required here, because a vehicle cannot be
 * released without a valid licence on file for the whole rental.
 *
 * Split out from `baseRegistrationFields` rather than reusing it: the
 * two sets have opposite optionality. Registration says "these are
 * optional — ask me later"; checkout says "these are mandatory — you
 * are booking a car".
 */
export const profileCompletionSchema = z
  .object({
    // Structured address parts — the server flattens these into
    // `residentialAddress`, exactly as registration does.
    ...addressSchema.shape,
    residentialAddress: z.string().min(5, 'Enter your residential address'),
    ghanaPostGpsCode: ghanaPostGpsCodeSchema,
    idType: idTypeSchema,
    idNumber: z.string().min(4, 'Enter your ID number'),
    licenseNumber: z.string().min(3, "Enter your driver's license number"),
    licenseIssuingAuthority: z.string().optional(),
    licenseExpiry: z.coerce.date(),
    emergencyContactName: z.string().min(2, 'Enter an emergency contact name'),
    emergencyContactPhone: ghanaPhoneSchema,
    emergencyContactRelation: z.string().min(2, 'Enter the relationship, e.g. Spouse'),
  })
  .refine(licenseNotExpired, licenseNotExpiredIssue);
export type ProfileCompletionInput = z.infer<typeof profileCompletionSchema>;
export type ProfileCompletionFormInput = z.input<typeof profileCompletionSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Enter your password'),
  turnstileToken: z.string().min(1).optional(), // required only after repeated failed logins, §12
});
export type LoginInput = z.infer<typeof loginSchema>;

export const passwordlessOtpRequestSchema = z.object({
  emailOrPhone: z.string().min(3),
});
export type PasswordlessOtpRequestInput = z.infer<typeof passwordlessOtpRequestSchema>;

export const passwordlessOtpVerifySchema = z.object({
  emailOrPhone: z.string().min(3),
  code: z.string().length(6, 'Enter the 6-digit code'),
});
export type PasswordlessOtpVerifyInput = z.infer<typeof passwordlessOtpVerifySchema>;

export const verificationStatusSchema = z.enum(['PENDING', 'VERIFIED', 'REJECTED']);
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;
