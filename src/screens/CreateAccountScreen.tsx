import React, { useRef, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { createThemedStyles, spacing } from '../theme';
import { AppHeader, Button, FormMessage, Input, ScreenWrapper } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useFocusOnArrival } from '../hooks/useFocusOnArrival';
import { openPrivacyPolicy, openTerms } from '../services/support';
import { ApiError } from '../services/http';
import type { SessionUser } from '../services/session';
import { validateEmail, validateName, validateNewPassword } from '../services/validation';

interface CreateAccountScreenProps {
  onBack: () => void;
  /** The screen Back leads to. */
  backLabel?: string;
  /** The account exists and the person is signed in. */
  onSuccess: (user: SessionUser) => void;
  onNavigateToSignIn: () => void;
}

type Field = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<Field, string>>;

export const CreateAccountScreen: React.FC<CreateAccountScreenProps> = ({
  onBack,
  backLabel,
  onSuccess,
  onNavigateToSignIn,
}) => {
  const styles = useStyles();
  const { registerWithEmail, signInWithGoogle, googleAvailable } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  const nameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useFocusOnArrival(nameRef);

  const clear = (field: Field) => {
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError(null);
  };

  const submit = async () => {
    if (busy) return;
    const next: FieldErrors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validateNewPassword(password),
    };
    setErrors(next);
    setFormError(null);
    if (next.name || next.email || next.password) return;

    setBusy('email');
    try {
      onSuccess(await registerWithEmail(name, email, password));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: 'An account with this email already exists. Try signing in.' });
      } else {
        setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      }
      setBusy(null);
    }
  };

  const google = async () => {
    if (busy) return;
    setFormError(null);
    setBusy('google');
    try {
      const user = await signInWithGoogle();
      if (user) onSuccess(user);
      else setBusy(null);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Google sign-in failed. Please try again.');
      setBusy(null);
    }
  };

  return (
    <ScreenWrapper>
      {/* Top Branding (Swippe + YOUR EVERYDAY ADVANTAGE) + Nav back to Welcome */}
      <AppHeader onBack={onBack} backLabel={backLabel} />

      {/* Screen Title */}
      <View style={styles.titleSection}>
        <Text style={styles.titleText}>Create an account</Text>
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitleText}>
        A little more you. Save your favourite deals and make every shop a smarter one.
      </Text>

      {/* Social sign-up. Only Google for now; Facebook and Apple come later. */}
      <Button
        label="Continue with Google"
        variant="social"
        socialType="google"
        onPress={google}
        loading={busy === 'google'}
        disabled={!googleAvailable || busy === 'email'}
      />
      {!googleAvailable ? <Text style={styles.soonText}>Google sign-up is coming soon.</Text> : null}

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or use your email</Text>
        <View style={styles.dividerLine} />
      </View>

      {/* Form Fields */}
      <View style={styles.formContainer}>
        <Input
          ref={nameRef}
          label="Name"
          placeholder="Your name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            clear('name');
          }}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          error={errors.name}
          maxLength={80}
        />

        <Input
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            clear('email');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.email}
          maxLength={254}
        />

        <Input
          ref={passwordRef}
          label="Password"
          placeholder="Create a password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clear('password');
          }}
          isPassword
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          helperText="Use at least 8 characters."
          error={errors.password}
          maxLength={72}
        />
      </View>

      {formError ? <FormMessage tone="error" message={formError} style={styles.formMessage} /> : null}

      {/* Primary Action Button */}
      <View style={styles.actionSection}>
        <Button
          label="Create an account"
          showArrow
          variant="primary"
          loading={busy === 'email'}
          disabled={busy === 'google'}
          onPress={submit}
        />
      </View>

      {/* Legal terms disclaimer */}
      <Text style={styles.termsText}>
        By creating an account, you agree to our{' '}
        <Text style={styles.linkText} onPress={() => void openTerms()} accessibilityRole="link">
          Terms
        </Text>{' '}
        and{' '}
        <Text style={styles.linkText} onPress={() => void openPrivacyPolicy()} accessibilityRole="link">
          Privacy Policy
        </Text>
        .
      </Text>

      {/* Bottom Sign-In Link */}
      <View style={styles.bottomLinkContainer}>
        <Text style={styles.bottomPrompt}>
          Already have an account?{' '}
          <Text style={styles.signInLink} onPress={onNavigateToSignIn} accessibilityRole="link">
            Sign in
          </Text>
        </Text>
      </View>
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
  soonText: {
    fontSize: 12,
    color: colors.textMutedDark,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.borderLight,
  },
  dividerText: {
    fontSize: 12,
    color: colors.textMutedDark,
  },
  formMessage: {
    marginTop: spacing.md,
  },

  titleSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  titleText: {
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 34,
    color: colors.primaryDark,
    letterSpacing: -0.4,
  },
  subtitleText: {
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 22,
    color: colors.primaryDark,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  formContainer: {
    gap: 8,
  },
  actionSection: {
    marginTop: spacing.xl,
  },
  termsText: {
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 16,
    color: colors.textMutedDark,
  },
  linkText: {
    color: colors.primaryDark,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  bottomLinkContainer: {
    marginTop: spacing['4xl'],
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  bottomPrompt: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.primaryDark,
  },
  signInLink: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
}));
