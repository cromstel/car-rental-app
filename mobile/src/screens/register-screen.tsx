import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Link } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { ThemedText } from '@/components/themed-text';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { apiFetch } from '@/lib/api/client';
import {
  individualRegistrationFields,
  type IndividualRegistrationFormInput,
  type IndividualRegistrationInput,
} from '@shared/types/customer';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

const ID_TYPES = ['GHANA_CARD', 'PASSPORT', 'VOTERS_ID'] as const;
type IdType = (typeof ID_TYPES)[number];

const defaultValues = {
  accountType: 'PRIVATE',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  phone: '',
  email: '',
  emailConfirm: '',
  residentialAddress: '',
  ghanaPostGpsCode: '',
  idType: 'GHANA_CARD' as IdType,
  idNumber: '',
  licenseNumber: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  password: '',
  turnstileToken: '',
} as unknown as IndividualRegistrationFormInput;

/**
 * Individual registration — same Zod schema as web (individualRegistrationFields
 * via @shared/types), so no validation drift is possible between platforms.
 * Corporate registration is not built on mobile yet (flagged, not in this pass).
 *
 * Turnstile has no RN SDK and validates the requesting page's *origin*
 * against the site key's configured hostnames, so an inline WebView HTML
 * string (origin about:blank) can never pass — this opens a real page on
 * this app's own domain (src/app/turnstile-embed) instead.
 */
export const RegisterScreen = () => {
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const pendingSubmit = useRef<IndividualRegistrationInput | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<IndividualRegistrationFormInput, unknown, IndividualRegistrationInput>({
    resolver: zodResolver(individualRegistrationFields),
    defaultValues,
  });

  const theme = useTheme();
  const idType = watch('idType') ?? 'GHANA_CARD';

  const submitRegistration = async (input: IndividualRegistrationInput) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const response = await apiFetch('/api/customers/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Registration failed');
      }
      setRegistered(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = (input: IndividualRegistrationInput) => {
    // Turnstile runs last, right before the real submit — the token must
    // be fresh (server-side verification is one-shot and short-lived).
    pendingSubmit.current = input;
    setShowTurnstile(true);
  };

  const handleTurnstileMessage = (event: { nativeEvent: { data: string } }) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        turnstileToken?: string;
        error?: string;
      };
      setShowTurnstile(false);
      if (payload.error || !payload.turnstileToken) {
        setSubmitError('Verification challenge failed — please try again.');
        return;
      }
      const input = pendingSubmit.current;
      if (!input) return;
      submitRegistration({ ...input, turnstileToken: payload.turnstileToken });
    } catch {
      setShowTurnstile(false);
      setSubmitError('Verification challenge failed — please try again.');
    }
  };

  if (registered) {
    return (
      <View style={styles.container}>
        <ThemedText type="title">Check your email</ThemedText>
        <ThemedText>
          We&rsquo;ve sent a verification link to your email address. Verify it, then log in below.
        </ThemedText>
        <Link href="/(auth)/login" asChild>
          <Pressable style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ color: theme.primaryForeground }}>Go to login</ThemedText>
          </Pressable>
        </Link>
      </View>
    );
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.container}>
        <ThemedText type="title">Register</ThemedText>

        <FormField
          control={control}
          name="firstName"
          label="First name"
          error={errors.firstName?.message}
        />
        <FormField
          control={control}
          name="lastName"
          label="Last name"
          error={errors.lastName?.message}
        />
        <FormField
          control={control}
          name="dateOfBirth"
          label="Date of birth (YYYY-MM-DD)"
          error={errors.dateOfBirth?.message as string | undefined}
        />
        <FormField
          control={control}
          name="phone"
          label="Phone (e.g. 024XXXXXXX)"
          error={errors.phone?.message}
          keyboardType="phone-pad"
        />
        <FormField
          control={control}
          name="email"
          label="Email"
          error={errors.email?.message}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <FormField
          control={control}
          name="residentialAddress"
          label="Residential address"
          error={errors.residentialAddress?.message}
        />
        <FormField
          control={control}
          name="ghanaPostGpsCode"
          label="Ghana Post GPS code (e.g. GA-183-9092)"
          error={errors.ghanaPostGpsCode?.message}
          autoCapitalize="characters"
        />

        {/* The hand-rolled chip row this replaced is what `SelectField` was
            promoted out of — it hardcoded the same '#208AEF' fill the search
            and payment screens would each have copied again. */}
        <SelectField
          label="ID type"
          value={idType}
          options={ID_TYPES.map((type) => ({ value: type, label: type.replace('_', ' ') }))}
          onChange={(type) => setValue('idType', type)}
        />

        <FormField
          control={control}
          name="idNumber"
          label="ID number"
          error={errors.idNumber?.message}
        />
        <FormField
          control={control}
          name="licenseNumber"
          label="Driver's licence number"
          error={errors.licenseNumber?.message}
        />
        <FormField
          control={control}
          name="licenseExpiry"
          label="Licence expiry (YYYY-MM-DD)"
          error={errors.licenseExpiry?.message as string | undefined}
        />
        <FormField
          control={control}
          name="emergencyContactName"
          label="Emergency contact name"
          error={errors.emergencyContactName?.message}
        />
        <FormField
          control={control}
          name="emergencyContactPhone"
          label="Emergency contact phone"
          error={errors.emergencyContactPhone?.message}
          keyboardType="phone-pad"
        />
        <FormField
          control={control}
          name="emergencyContactRelation"
          label="Relationship (e.g. Spouse)"
          error={errors.emergencyContactRelation?.message}
        />
        <FormField
          control={control}
          name="password"
          label="Password (min. 12 characters)"
          error={errors.password?.message}
          secureTextEntry
        />

        {submitError && <ThemedText themeColor="destructive">{submitError}</ThemedText>}

        <Pressable
          style={[styles.button, { backgroundColor: theme.primary }]}
          onPress={() => {
            handleSubmit(onSubmit)();
          }}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={theme.primaryForeground} />
          ) : (
            <ThemedText style={{ color: theme.primaryForeground }}>Register</ThemedText>
          )}
        </Pressable>

        <Link href="/(auth)/login" asChild>
          <Pressable>
            <ThemedText type="link">Already have an account? Log in</ThemedText>
          </Pressable>
        </Link>
      </ScrollView>

      <Modal visible={showTurnstile} animationType="slide">
        <WebView
          source={{ uri: `${API_BASE_URL}/turnstile-embed` }}
          onMessage={(event) => {
            handleTurnstileMessage({
              nativeEvent: { data: event.nativeEvent.data },
            });
          }}
          style={styles.webview}
        />
        <Pressable style={styles.cancelButton} onPress={() => setShowTurnstile(false)}>
          <ThemedText>Cancel</ThemedText>
        </Pressable>
      </Modal>
    </>
  );
};

type FormFieldProps = {
  control: ReturnType<
    typeof useForm<IndividualRegistrationFormInput, unknown, IndividualRegistrationInput>
  >['control'];
  name: keyof IndividualRegistrationFormInput;
  label: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'characters';
};

/**
 * Delegates to the shared `TextField` rather than restating its label +
 * input + error layout. The local copy this replaced also had no
 * `placeholderTextColor` and a hardcoded '#ccc' border, so its inputs were
 * near-unreadable in dark mode — the exact bug TextField exists to fix.
 */
const FormField = ({
  control,
  name,
  label,
  error,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
}: FormFieldProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field: { onChange, onBlur, value } }) => (
      <TextField
        label={label}
        error={error}
        onBlur={onBlur}
        onChangeText={onChange}
        value={typeof value === 'string' ? value : ''}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    )}
  />
);

// Input and chip styles are gone: those blocks now live once, in
// components/ui/text-field.tsx and components/ui/select-field.tsx. What is
// left is genuinely local to this screen (the Turnstile WebView modal), plus
// a button whose fill comes from useTheme() at the call site rather than a
// second hardcoded copy of the brand blue.
const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: 10, padding: 24 },
  button: {
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  webview: { flex: 1 },
  cancelButton: { padding: 16, alignItems: 'center' },
});
