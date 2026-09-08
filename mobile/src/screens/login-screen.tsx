import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Link } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { customerAuthClient } from '@/lib/auth/client';

/**
 * Password sign-in + the MFA challenge step. Uses customerAuthClient
 * (bridged via @better-auth/expo) directly — not apiFetch — since this IS
 * one of Better Auth's own endpoints, and the Expo client plugin captures
 * the resulting session into SecureStore automatically for calls made
 * through it (documented behavior; a raw fetch would not get this).
 */
export const LoginScreen = () => {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'password' | 'mfa'>('password');
  const [mfaCode, setMfaCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePasswordSubmit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const { data, error: signInError } = await customerAuthClient.signIn.email({
        email,
        password,
      });

      if (signInError) {
        if (signInError.status === 403) {
          setError('Please verify your email address before signing in.');
        } else {
          setError(signInError.message ?? 'Sign in failed');
        }
        return;
      }

      // twoFactorRedirect: this account has MFA enabled — a session is
      // NOT yet established, a second step is required. Session state
      // (session-context.tsx) only flips to 'authenticated' once the code
      // below is verified.
      if (data && 'twoFactorRedirect' in data && data.twoFactorRedirect) {
        setStep('mfa');
        return;
      }
      // Otherwise the session is already live — index.tsx's gate redirects.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMfaSubmit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const { error: mfaError } = useBackupCode
        ? await customerAuthClient.twoFactor.verifyBackupCode({ code: mfaCode })
        : await customerAuthClient.twoFactor.verifyTotp({ code: mfaCode });

      if (mfaError) {
        setError(mfaError.message ?? 'Invalid code');
        return;
      }
      // Success — session-context.tsx picks up the new session automatically.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === 'mfa') {
    return (
      <View style={styles.container}>
        <ThemedText type="title">Verification code</ThemedText>
        <ThemedText type="small">
          Enter the {useBackupCode ? 'backup' : '6-digit'} code from your authenticator app.
        </ThemedText>
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholderTextColor={theme.textSecondary}
          placeholder={useBackupCode ? 'Backup code' : '000000'}
          value={mfaCode}
          onChangeText={setMfaCode}
          keyboardType={useBackupCode ? 'default' : 'number-pad'}
          maxLength={useBackupCode ? undefined : 6}
          autoFocus
        />
        {error && <ThemedText themeColor="destructive">{error}</ThemedText>}
        <Pressable
          style={[styles.button, { backgroundColor: theme.primary }]}
          onPress={handleMfaSubmit}
          disabled={isSubmitting || mfaCode.length === 0}
        >
          {isSubmitting ? (
            <ActivityIndicator color={theme.primaryForeground} />
          ) : (
            <ThemedText style={{ color: theme.primaryForeground }}>Verify</ThemedText>
          )}
        </Pressable>
        <Pressable onPress={() => setUseBackupCode((v) => !v)}>
          <ThemedText type="link">
            {useBackupCode ? 'Use authenticator code instead' : 'Use a backup code instead'}
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ThemedText type="title">Log in</ThemedText>
      <TextInput
        style={[styles.input, { borderColor: theme.border, color: theme.text }]}
        placeholderTextColor={theme.textSecondary}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextInput
        style={[styles.input, { borderColor: theme.border, color: theme.text }]}
        placeholderTextColor={theme.textSecondary}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
      />
      {error && <ThemedText themeColor="destructive">{error}</ThemedText>}
      <Pressable
        style={[styles.button, { backgroundColor: theme.primary }]}
        onPress={handlePasswordSubmit}
        disabled={isSubmitting || !email || !password}
      >
        {isSubmitting ? (
          <ActivityIndicator color={theme.primaryForeground} />
        ) : (
          <ThemedText style={{ color: theme.primaryForeground }}>Log in</ThemedText>
        )}
      </Pressable>
      <Link href="/(auth)/register" asChild>
        <Pressable>
          <ThemedText type="link">Don&rsquo;t have an account? Register</ThemedText>
        </Pressable>
      </Link>
    </View>
  );
};

// Colours are applied inline from `useTheme()` at each call site rather than
// baked in here: the hardcoded '#ccc' border and '#208AEF' fill this file
// used to carry were a second, drifting copy of constants/theme.ts, and the
// missing `placeholderTextColor` left placeholders near-invisible in dark
// mode (RN defaults it to a light grey regardless of scheme).
const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: 12, padding: 24 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
  button: {
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
});
