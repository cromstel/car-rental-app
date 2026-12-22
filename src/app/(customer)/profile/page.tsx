'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Loader2,
  User,
  Mail,
  Phone,
  Shield,
  Calendar,
  Eye,
  EyeOff,
  MapPin,
  Lock,
  FileCheck,
  Upload,
} from 'lucide-react';
import { useMe, useSendPhoneOtp, useVerifyPhoneOtp } from '@/hooks/useMe';
import { CompleteProfileForm } from '@/components/forms/CompleteProfileForm';
import { AddressFields } from '@/components/forms/AddressFields';
import { z } from 'zod';

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'default'> = {
  VERIFIED: 'success',
  PENDING: 'warning',
  REJECTED: 'destructive',
  default: 'default',
};

const profileSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  phone: z.string().min(6, 'Valid phone number is required'),
});

const ProfilePage = () => {
  const [activeTab, setActiveTab] = useState<'info' | 'address' | 'verification' | 'security'>(
    'info',
  );
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  const { data, isLoading, error, refetch } = useMe();
  const sendOtp = useSendPhoneOtp();
  const verifyOtp = useVerifyPhoneOtp();

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: '', lastName: '', phone: '' },
  });

  useEffect(() => {
    if (data?.customer) {
      profileForm.reset({
        firstName: data.customer.firstName || '',
        lastName: data.customer.lastName || '',
        phone: data.customer.phone || '',
      });
      if ((data.customer as any).image) {
        setProfileImagePreview((data.customer as any).image);
      }
    }
  }, [data, profileForm]);

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading your profile...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
          <p className="text-destructive">
            {error instanceof Error ? error.message : 'Could not load profile'}
          </p>
          <Button onClick={() => refetch()} className="mt-4">
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const { customer } = data!;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'image/jpeg' && file.type !== 'image/png' && file.type !== 'image/webp') {
      toast.error('Only JPEG, PNG and WebP images are accepted');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be under 2MB');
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

  const onUpdateProfile = profileForm.handleSubmit(async (values) => {
    setIsUpdatingProfile(true);
    try {
      const payload = {
        ...values,
        ...(imageBase64 && imageMimeType ? { imageBase64, imageMimeType } : {}),
      };

      const response = await fetch('/api/customers/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resData = await response.json();
      if (!response.ok) throw new Error(resData.error ?? 'Failed to update profile');
      toast.success('Profile and avatar updated successfully');
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setIsUpdatingProfile(false);
    }
  });

  const handleSendPhoneOtp = async () => {
    try {
      await sendOtp.mutateAsync();
      setPhoneOtpSent(true);
      toast.success(`Code sent to ${customer.phone}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send code');
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (phoneOtpCode.length !== 6) return;
    try {
      await verifyOtp.mutateAsync(phoneOtpCode);
      toast.success('Phone number verified');
      setPhoneOtpCode('');
      setPhoneOtpSent(false);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error('Please enter your current password');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      const response = await fetch('/api/auth/customer/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) throw new Error('Failed to change password');
      toast.success('Password changed successfully');
      setNewPassword('');
      setConfirmPassword('');
      setIsChangingPassword(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change password');
      setIsChangingPassword(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="text-center">
        <h1 className="font-display text-3xl font-semibold">Account & Profile</h1>
        <p className="mt-2 text-muted-foreground">
          Manage your personal information, avatar, address, KYC verification, and security
        </p>
      </header>

      {/* Recommended Tab Navigation */}
      <div className="flex items-center justify-center border-b border-border gap-2 overflow-x-auto pb-px">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'info'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <User className="h-4 w-4" /> Account Info
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('address')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'address'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="h-4 w-4" /> Address & Details
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('verification')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'verification'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileCheck className="h-4 w-4" /> Verification & KYC
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'security'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Lock className="h-4 w-4" /> Security
        </button>
      </div>

      {/* Tab Content: Account Info */}
      {activeTab === 'info' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Account Information & Avatar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Form {...profileForm}>
              <form onSubmit={onUpdateProfile} className="space-y-6">
                {/* Avatar Upload Box */}
                <div className="flex items-center gap-6 p-4 rounded-xl border border-border bg-muted/30">
                  <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-primary/40 bg-muted shrink-0 shadow-md">
                    {profileImagePreview ? (
                      <Image
                        src={profileImagePreview}
                        alt="Customer Avatar"
                        fill
                        className="object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground bg-primary/10 font-bold text-lg">
                        {customer.firstName?.[0] || 'C'}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <label className="text-sm font-semibold block text-foreground">
                      Profile Picture / Avatar
                    </label>
                    <p className="text-xs text-muted-foreground">
                      JPEG, PNG or WebP under 2MB. Automatically resized and optimized to 256x256px
                      WebP.
                    </p>
                    <label className="inline-flex items-center gap-2 mt-2 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium cursor-pointer hover:bg-primary/90 transition-colors shadow-sm">
                      <Upload className="h-3.5 w-3.5" /> Choose image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <FormField
                    control={profileForm.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="First Name" {...field} />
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
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Last Name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="p-4 rounded-lg bg-muted/40 border border-border/40">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      Email Address
                    </Label>
                    <p className="mt-1 font-semibold text-base">{customer.email}</p>
                  </div>
                  <FormField
                    control={profileForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="Phone Number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="p-4 rounded-lg bg-muted/40 border border-border/40">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      Date of Birth
                    </Label>
                    <p className="mt-1 font-semibold text-base">
                      {customer.dateOfBirth
                        ? new Date(customer.dateOfBirth).toLocaleDateString('en-GB')
                        : 'Not set'}
                    </p>
                  </div>
                  <div className="p-4 rounded-lg bg-muted/40 border border-border/40">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      License Expiry
                    </Label>
                    <p className="mt-1 font-semibold text-base">
                      {customer.licenseExpiry
                        ? new Date(customer.licenseExpiry).toLocaleDateString('en-GB')
                        : 'Not set'}
                    </p>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="submit" disabled={isUpdatingProfile}>
                    {isUpdatingProfile ? 'Saving...' : 'Save Profile & Avatar'}
                  </Button>
                  <Button
                    onClick={() => setActiveTab('address')}
                    type="button"
                    variant="outline"
                    className="gap-2"
                  >
                    Edit Address & Details →
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Tab Content: Address & Verification Details */}
      {activeTab === 'address' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              Address & Personal Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-6">
              Update your residential address, Ghana Post GPS code, ID information, and emergency
              contact details below.
            </p>
            <CompleteProfileForm
              defaultValues={{
                firstName: customer.firstName || '',
                lastName: customer.lastName || '',
                streetAddress: customer.streetAddress || '',
                postalCode: customer.postalCode || '',
                city: customer.city || '',
                region: customer.region || '',
                country: customer.country || 'Ghana',
                ghanaPostGpsCode: customer.ghanaPostGpsCode || '',
                idType: (customer.idType as any) || undefined,
                idNumber: customer.idNumber || '',
                licenseNumber: customer.licenseNumber || '',
                licenseExpiry: customer.licenseExpiry
                  ? new Date(customer.licenseExpiry)
                  : undefined,
                emergencyContactName: customer.emergencyContactName || '',
                emergencyContactPhone: customer.emergencyContactPhone || '',
                emergencyContactRelation: customer.emergencyContactRelation || '',
              }}
              onComplete={() => refetch()}
            />
          </CardContent>
        </Card>
      )}

      {/* Tab Content: Verification & KYC */}
      {activeTab === 'verification' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Verification Status & KYC
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border border-border/40">
              <div>
                <p className="font-semibold text-base">Overall Status</p>
                <p className="text-sm text-muted-foreground">
                  Determines your ability to book and rent vehicles
                </p>
              </div>
              <Badge
                variant={STATUS_VARIANT[customer.verificationStatus] ?? 'default'}
                className="px-3 py-1 text-sm font-semibold"
              >
                {customer.verificationStatus}
              </Badge>
            </div>

            <Separator />

            <div className="space-y-4">
              {/* Email Verification */}
              <div className="flex items-center justify-between p-3 rounded-lg border border-border/40">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">Email Address</p>
                    <p className="text-sm text-muted-foreground">{customer.email}</p>
                  </div>
                </div>
                <Badge variant={customer.emailVerified ? 'success' : 'warning'}>
                  {customer.emailVerified ? 'Verified' : 'Check inbox'}
                </Badge>
              </div>

              {/* Phone Verification */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg border border-border/40 gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 text-green-600">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">Phone Number</p>
                    <p className="text-sm text-muted-foreground">{customer.phone}</p>
                  </div>
                </div>
                {customer.phoneVerified ? (
                  <Badge variant="success">Verified</Badge>
                ) : (
                  <div className="flex items-center gap-2">
                    {!phoneOtpSent ? (
                      <Button size="sm" onClick={handleSendPhoneOtp} disabled={sendOtp.isPending}>
                        {sendOtp.isPending ? 'Sending...' : 'Send code'}
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Input
                          type="text"
                          placeholder="000000"
                          maxLength={6}
                          value={phoneOtpCode}
                          onChange={(e) =>
                            setPhoneOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          className="w-[100px]"
                        />
                        <Button
                          size="sm"
                          onClick={handleVerifyPhoneOtp}
                          disabled={verifyOtp.isPending || phoneOtpCode.length !== 6}
                        >
                          {verifyOtp.isPending ? 'Verifying...' : 'Verify'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleSendPhoneOtp}
                          disabled={sendOtp.isPending}
                        >
                          Resend
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ID Document */}
              <div className="flex items-center justify-between p-3 rounded-lg border border-border/40">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">Identity Document</p>
                    <p className="text-sm text-muted-foreground">
                      {customer.idType || 'Not set'} —{' '}
                      {customer.idDocumentUrl ? 'Uploaded' : 'Not uploaded'}
                    </p>
                  </div>
                </div>
                <Badge variant={customer.idDocumentUrl ? 'success' : 'warning'}>
                  {customer.idDocumentUrl ? 'Uploaded' : 'Pending'}
                </Badge>
              </div>

              {/* License Document */}
              <div className="flex items-center justify-between p-3 rounded-lg border border-border/40">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">Driver&apos;s Licence</p>
                    <p className="text-sm text-muted-foreground">
                      {customer.licenseDocumentUrl ? 'Uploaded' : 'Not uploaded'}
                      {customer.licenseExpiry &&
                        ` · Expires ${new Date(customer.licenseExpiry).toLocaleDateString('en-GB')}`}
                    </p>
                  </div>
                </div>
                <Badge variant={customer.licenseDocumentUrl ? 'success' : 'warning'}>
                  {customer.licenseDocumentUrl ? 'Uploaded' : 'Pending'}
                </Badge>
              </div>
            </div>

            {customer.verificationStatus !== 'VERIFIED' && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
                <p className="font-medium text-warning-foreground">Verification incomplete</p>
                <p className="mt-1 text-muted-foreground">
                  Complete all items above and ensure documents are uploaded. Our team reviews
                  submissions within 1 business day.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab Content: Security */}
      {activeTab === 'security' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Account Security & Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your password must be at least 6 characters. Use a robust mix of letters, numbers, and
              symbols.
            </p>
            <div className="space-y-4 max-w-md">
              <div>
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative mt-1">
                  <Input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter new password (min 12 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="mt-1"
                />
              </div>
              <Button
                type="submit"
                onClick={handleChangePassword}
                disabled={
                  isChangingPassword || newPassword.length < 12 || newPassword !== confirmPassword
                }
                className="w-full sm:w-auto"
              >
                {isChangingPassword ? 'Changing Password...' : 'Change Password'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </main>
  );
};

ProfilePage;

export default ProfilePage;
