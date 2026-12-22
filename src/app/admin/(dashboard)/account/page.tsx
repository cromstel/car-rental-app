'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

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
import { User, Phone, Mail, Shield, Lock, Upload } from 'lucide-react';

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
  ...addressSchema.shape,
});

/**
 * Staff account page — allows managing profile details, phone, address,
 * profile image upload, changing password, and managing 2FA (MFA) via clean tabs.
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

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'password'>('profile');
  const [disablingMfa, setDisablingMfa] = useState(false);
  const [showDisableMfaForm, setShowDisableMfaForm] = useState(false);
  const [mfaPassword, setMfaPassword] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      streetAddress: '',
      city: '',
      region: '',
      postalCode: '',
      country: 'Ghana',
    },
  });
  const [addressCountry, setAddressCountry] = useState('Ghana');

  useEffect(() => {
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
          if (data.user.image) {
            setProfileImagePreview(data.user.image);
          }
        }
      })
      .catch(() => {});
  }, [user?.name, profileForm]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      toast.error('Only JPEG and PNG images are accepted');
      return;
    }

    if (file.size > 1 * 1024 * 1024) {
      toast.error('Image size must be under 1MB');
      return;
    }

    setImageMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setProfileImagePreview(result);
      const base64Data = result.split(',')[1];
      setImageBase64(base64Data);
    };
    reader.readAsDataURL(file);
  };

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onUpdateProfile = profileForm.handleSubmit(async (values) => {
    setUpdatingProfile(true);
    try {
      const payload = {
        ...values,
        ...(imageBase64 && imageMimeType ? { imageBase64, imageMimeType } : {}),
      };

      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to update profile');
      toast.success('Profile, contact details and avatar updated successfully');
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
      toast.success('Password updated successfully');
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
    <div className="max-w-2xl space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold">Your Account & Profile</h1>
        <p className="mt-2 text-muted-foreground">
          Manage your personal profile, secure password, and 2FA authentication settings
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-border gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'profile'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <User className="h-4 w-4" /> Profile & Contact
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'security'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Shield className="h-4 w-4" /> Two-Factor (2FA)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('password')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'password'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Lock className="h-4 w-4" /> Change Password
        </button>
      </div>

      {/* Tab 1: Profile & Contact Details */}
      {activeTab === 'profile' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <User className="h-5 w-5 text-primary" /> Profile & Contact Information
            </h2>
            <p className="text-sm text-muted-foreground">
              Update your profile picture (max 1MB, auto-resized to 256x256), personal contact
              details, and address
            </p>
          </div>

          <Form {...profileForm}>
            <form onSubmit={onUpdateProfile} className="flex flex-col gap-6">
              {/* Profile Avatar Upload */}
              <div className="flex items-center gap-6 p-4 rounded-xl border border-border bg-muted/30">
                <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-primary/40 bg-muted shrink-0 shadow-md">
                  {profileImagePreview ? (
                    <Image
                      src={profileImagePreview}
                      alt="Profile Avatar"
                      fill
                      className="object-cover object-center"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground bg-primary/10 font-bold text-lg">
                      {profileForm.getValues('firstName')?.[0] || 'U'}
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 flex-1">
                  <label className="text-sm font-semibold block text-foreground">
                    Profile Picture
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Accepted: JPEG or PNG under 1MB. Automatically optimized and resized to
                    256x256px WebP.
                  </p>
                  <label className="inline-flex items-center gap-2 mt-2 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium cursor-pointer hover:bg-primary/90 transition-colors shadow-sm">
                    <Upload className="h-3.5 w-3.5" /> Choose image
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={profileForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-muted-foreground" /> First Name
                      </FormLabel>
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
                      <FormLabel className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-muted-foreground" /> Last Name
                      </FormLabel>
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
                    <FormLabel className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Phone Number
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="+233 24 000 0000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* Structured address card */}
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
                <Input
                  type="email"
                  placeholder="staff@citcarrentals.com"
                  value={user?.email ?? ''}
                  disabled
                  className="bg-muted cursor-not-allowed"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Email address cannot be changed directly for security reasons.
                </p>
              </div>
              <Button type="submit" size="lg" disabled={updatingProfile}>
                {updatingProfile ? 'Saving…' : 'Save profile & contact details'}
              </Button>
            </form>
          </Form>
        </div>
      )}

      {/* Tab 2: Two-Factor Authentication Section */}
      {activeTab === 'security' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" /> Two-Factor Authentication (2FA)
            </h2>
            <p className="text-sm text-muted-foreground">
              Add an extra layer of security to your account by requiring an authenticator app code
              when signing in.
            </p>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-border">
            <div>
              <p className="font-medium text-sm">Status</p>
              <p className="text-xs text-muted-foreground">
                {isTwoFactorEnabled
                  ? 'Enabled (Authenticator App configured)'
                  : 'Disabled (Optional)'}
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
                <label className="block text-xs font-medium mb-1">
                  Confirm password to disable 2FA
                </label>
                <Input
                  type="password"
                  value={mfaPassword}
                  onChange={(e) => setMfaPassword(e.target.value)}
                  placeholder="Your account password"
                  required
                />
              </div>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={disablingMfa || !mfaPassword}
              >
                {disablingMfa ? 'Disabling…' : 'Confirm and Disable 2FA'}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Tab 3: Password Change Section */}
      {activeTab === 'password' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" /> Change Password
            </h2>
            <p className="text-sm text-muted-foreground">
              Update your password regularly to keep your account secure
            </p>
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
                      <Input
                        type="password"
                        placeholder="••••••••••••"
                        autoComplete="current-password"
                        {...field}
                      />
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
                      <Input
                        type="password"
                        placeholder="••••••••••••"
                        autoComplete="new-password"
                        {...field}
                      />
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
                      <Input
                        type="password"
                        placeholder="••••••••••••"
                        autoComplete="new-password"
                        {...field}
                      />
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
      )}
    </div>
  );
};

export default AccountPage;
