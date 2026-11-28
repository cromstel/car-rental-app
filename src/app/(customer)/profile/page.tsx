'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Loader2, User, Mail, Phone, Shield, Calendar, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useMe, useSendPhoneOtp, useVerifyPhoneOtp } from '@/hooks/useMe';

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'default'> = {
  VERIFIED: 'success',
  PENDING: 'warning',
  REJECTED: 'destructive',
  default: 'default',
};

const ProfilePage = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);

  const { data, isLoading, error, refetch } = useMe();
  const sendOtp = useSendPhoneOtp();
  const verifyOtp = useVerifyPhoneOtp();

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading your profile...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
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
    if (newPassword.length < 12) {
      toast.error('Password must be at least 12 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      // Better Auth's signed-in password-change operation is changePassword
      // (POST /api/auth/customer/change-password), which requires both
      // currentPassword and newPassword. The reset-password operation
      // instead requires a reset token — wrong for a signed-in user.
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
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href="/bookings"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to bookings
        </Link>
        <LogoIcon size={32} />
      </div>

      <header className="text-center">
        <h1 className="font-display text-3xl font-semibold">Profile</h1>
        <p className="mt-2 text-muted-foreground">
          Manage your account settings and verification
        </p>
      </header>

      {/* Account Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="text-xs text-muted-foreground">Full Name</Label>
              <p className="mt-1 font-medium">{customer.fullName}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Email</Label>
              <p className="mt-1 font-medium">{customer.email}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Phone</Label>
              <p className="mt-1 font-medium">{customer.phone}</p>
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">License Expiry</Label>
              <p className="mt-1 font-medium">
                {customer.licenseExpiry
                  ? new Date(customer.licenseExpiry).toLocaleDateString('en-GB')
                  : 'Not set'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Verification Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Verification Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Overall Status</p>
              <p className="text-sm text-muted-foreground">
                Determines your ability to book vehicles
              </p>
            </div>
            <Badge variant={STATUS_VARIANT[customer.verificationStatus] ?? 'default'}>
              {customer.verificationStatus}
            </Badge>
          </div>

          <Separator />

          <div className="space-y-3">
            {/* Email Verification */}
            <div className="flex items-center justify-between">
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
                {customer.emailVerified ? 'Verified' : 'Check your inbox'}
              </Badge>
            </div>

            {/* Phone Verification */}
            <div className="flex items-center justify-between">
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
            <div className="flex items-center justify-between">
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
            <div className="flex items-center justify-between">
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
              <p className="font-medium">Verification incomplete</p>
              <p className="mt-1 text-muted-foreground">
                Complete all items above to unlock booking. Our team reviews documents within 1
                business day.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Your password must be at least 12 characters. Use a mix of letters, numbers, and
            symbols.
          </p>
          <div className="space-y-3">
            <div>
              <Label htmlFor="current-password">Current Password</Label>
              <Input
                id="current-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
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
                  className="absolute right-2 top-1/2 -translate-y-1/2"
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
              />
            </div>
            <Button
              onClick={handleChangePassword}
              disabled={
                isChangingPassword || newPassword.length < 12 || newPassword !== confirmPassword
              }
            >
              {isChangingPassword ? 'Changing...' : 'Change Password'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default ProfilePage;