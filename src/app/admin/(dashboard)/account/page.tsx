'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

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
import { AddressFields } from '@/components/forms/AddressFields';
import { staffAuthClient } from '@/lib/auth/client';
import { useChangeStaffPassword } from '@/hooks/useChangePassword';
import { addressSchema, passwordSchema } from '@/types/common';
import { User, Phone, Mail, Shield, Lock, LogOut } from 'lucide-react';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const profileSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  phone: z.string().min(6, 'Valid phone number is required'),
  // Structured address — the shared shape from src/types/common.ts, so
  // this form and the customer/branch/corporate forms collect the same
  // parts in the same way.
  ...addressSchema.shape,
});

/**
 * Staff account page — allows managing profile details, phone, address,
 * changing password, and managing 2FA (MFA) activation/deactivation in the dashboard.
 */
const AccountPage = () => {
  const router = useRouter();
  const changePassword = useChangeStaffPassword();
  const sessionResult = staffAuthClient.useSession() as {
    data?: { user?: { id?: string; name?: string; email?: string; twoFactorEnabled?: boolean } };
    refetch: () => void;
  };
  const user = sessionResult?.data?.user;
  const isTwoFactorEnabled = Boolean(user?.twoFactorEnabled);

  const [disablingMfa, setDisablingMfa] = useState(false);
  const [showDisableMfaForm, setShowDisableMfaForm] = useState(false);
  const [mfaPassword, setMfaPassword] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: '', lastName: '', phone: '', streetAddress: '', city: '', region: '', postalCode: '', country: 'Ghana' },
  });
  // Keeps the AddressFields card's Ghana-Post-GPS visibility in step
  // with the form's country value (the card watches its own copy).
  const [addressCountry, setAddressCountry] = useState('Ghana');

  useEffect(() => {
    // Fetch profile contact details
    fetch('/api/users/me')
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) {
          const names = (data.user.fullName ?? user?.name ?? '').split(' ');
          const fName = data.user.firstName ?? names[0] ?? '';
          const lName = data.user.lastName ?? names.slice(1).join(' ') ?? '';
          profileForm.reset({
            firstName: fName,
            lastName: lName,
            phone: data.user.phone ?? '',
            streetAddress: data.user.streetAddress ?? data.user.residentialAddress ?? '',
            city: data.user.city ?? '',
            region: data.user.region ?? '',
            postalCode: data.user.postalCode ?? '',
            country: data.user.country ?? 'Ghana',
          });
        }
      })
      .catch(() => {});
  }, [user?.name, profileForm]);

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onUpdateProfile = profileForm.handleSubmit(async (values) => {
    setUpdatingProfile(true);
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to update profile');
      toast.success('Profile and contact details updated successfully');
      sessionResult.refetch();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update profile');
    } finally {
      setUpdatingProfile(false);
    }
  });

  const onSubmitPassword = passwordForm.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      toast.success('Password updated');
      passwordForm.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change your password');
    }
  });

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaPassword) return;
    setDisablingMfa(true);
    try {
      const { error } = await staffAuthClient.twoFactor.disable({ password: mfaPassword });
      if (error) throw new Error(error.message ?? 'Could not disable 2FA');
      toast.success('Two-factor authentication disabled');
      setShowDisableMfaForm(false);
      setMfaPassword('');
      sessionResult.refetch();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not disable 2FA');
    } finally {
      setDisablingMfa(false);
    }
  };

  return (
    <div className="max-w-xl space-y-10 pb-12">
      <div>
        <h1 className="text-3xl font-bold">Your Account & Profile</h1>
        <p className="mt-2 text-muted-foreground">Manage your contact details, phone, address, security, password, and 2FA</p>
      </div>

      {/* Profile & Contact Details Section */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <User className="h-5 w-5 text-primary" /> Contact & Profile Information
          </h2>
          <p className="text-sm text-muted-foreground">Update your personal contact details, phone number, and address</p>
        </div>

        <Form {...profileForm}>
          <form onSubmit={onUpdateProfile} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={profileForm.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-muted-foreground" /> First Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter first name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-muted-foreground" /> Last Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter last name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={profileForm.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-muted-foreground" /> Phone Number</FormLabel>
                  <FormControl>
                    <Input placeholder="+233 24 000 0000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {/* Structured address card — Street Name, Postal/GPS Code,
                Region, City, Country. */}
            <div className="space-y-2">
              <AddressFields
                control={profileForm.control}
                showGhanaPostGpsCode={false}
                onCountryChange={setAddressCountry}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" /> Email Address (Read-only)
              </label>
              <Input type="email" placeholder="staff@citcarrentals.com" value={user?.email ?? ''} disabled className="bg-muted cursor-not-allowed" />
              <p className="text-xs text-muted-foreground mt-1">Email address cannot be changed directly for security reasons.</p>
            </div>
            <Button type="submit" size="lg" disabled={updatingProfile}>
              {updatingProfile ? 'Saving…' : 'Save profile & contact details'}
            </Button>
          </form>
        </Form>
      </div>

      {/* Two-Factor Authentication Section */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" /> Two-Factor Authentication (2FA)
          </h2>
          <p className="text-sm text-muted-foreground">
            Add an extra layer of security to your account by requiring an authenticator app code when signing in.
          </p>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-border">
          <div>
            <p className="font-medium text-sm">Status</p>
            <p className="text-xs text-muted-foreground">
              {isTwoFactorEnabled ? 'Enabled (Authenticator App configured)' : 'Disabled (Optional)'}
            </p>
          </div>
          <div>
            {isTwoFactorEnabled ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDisableMfaForm(!showDisableMfaForm)}
              >
                {showDisableMfaForm ? 'Cancel' : 'Disable 2FA'}
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href="/admin/auth/mfa-setup">Set up 2FA</Link>
              </Button>
            )}
          </div>
        </div>

        {showDisableMfaForm && isTwoFactorEnabled && (
          <form onSubmit={handleDisableMfa} className="space-y-3 pt-2 border-t border-border">
            <div>
              <label className="block text-xs font-medium mb-1">Confirm password to disable 2FA</label>
              <Input
                type="password"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
                placeholder="Your account password"
                required
              />
            </div>
            <Button type="submit" variant="destructive" size="sm" disabled={disablingMfa || !mfaPassword}>
              {disablingMfa ? 'Disabling…' : 'Confirm and Disable 2FA'}
            </Button>
          </form>
        )}
      </div>

      {/* Password Change Section */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" /> Change Password
          </h2>
          <p className="text-sm text-muted-foreground">Update your password regularly to keep your account secure</p>
        </div>

        <Form {...passwordForm}>
          <form onSubmit={onSubmitPassword} className="flex flex-col gap-4">
            <FormField
              control={passwordForm.control}
              name="currentPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••••••" autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={passwordForm.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••••••" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={passwordForm.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm new password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••••••" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" size="lg" disabled={changePassword.isPending}>
              {changePassword.isPending ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
};

export default AccountPage;
