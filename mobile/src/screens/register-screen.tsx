import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Link } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { ThemedText } from '@/components/themed-text';
import { apiFetch } from '@/lib/api/client';
import {
  individualRegistrationFields,
  type IndividualRegistrationFormInput,
  type IndividualRegistrationInput,
} from '@shared/types/customer';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

const ID_TYPES = ['GHANA_CARD', 'PASSPORT', 'VOTERS_ID'] as const;

const defaultValues = {
  accountType: 'INDIVIDUAL',
  fullName: '',
  phone: '',
  email: '',
  residentialAddress: '',
  ghanaPostGpsCode: '',
  idType: 'GHANA_CARD',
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

  const idType = watch('idType');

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
          We&rsquo;ve sent a verification link to your email address. Verify it, then log in
          below.
        </ThemedText>
        <Link href="/(auth)/login" asChild>
          <Pressable style={styles.button}>
            <ThemedText style={styles.buttonLabel}>Go to login</ThemedText>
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
          name="fullName"
          label="Full legal name"
          error={errors.fullName?.message}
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

        <ThemedText type="small">ID type</ThemedText>
        <View style={styles.chipRow}>
          {ID_TYPES.map((type) => (
            <Pressable
              key={type}
              style={[styles.chip, idType === type && styles.chipSelected]}
              onPress={() => setValue('idType', type)}
            >
              <ThemedText type="small">{type.replace('_', ' ')}</ThemedText>
            </Pressable>
          ))}
        </View>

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
          style={styles.button}
          onPress={handleSubmit(onSubmit)}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.buttonLabel}>Register</ThemedText>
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
          onMessage={handleTurnstileMessage}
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

const FormField = ({
  control,
  name,
  label,
  error,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
}: FormFieldProps) => (
  <View style={styles.field}>
    <ThemedText type="small">{label}</ThemedText>
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value } }) => (
        <TextInput
          style={styles.input}
          onBlur={onBlur}
          onChangeText={onChange}
          value={typeof value === 'string' ? value : ''}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      )}
    />
    {error && <ThemedText themeColor="destructive">{error}</ThemedText>}
  </View>
);

const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: 10, padding: 24 },
  field: { gap: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipSelected: { backgroundColor: '#208AEF', borderColor: '#208AEF' },
  button: {
    backgroundColor: '#208AEF',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  buttonLabel: { color: '#ffffff' },
  webview: { flex: 1 },
  cancelButton: { padding: 16, alignItems: 'center' },
});
