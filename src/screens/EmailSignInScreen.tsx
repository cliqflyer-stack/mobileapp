import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { createThemedStyles, spacing } from '../theme';
import {
  AppHeader,
  Button,
  Input,
  CalloutCard,
  FormMessage,
  ScreenWrapper,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useFocusOnArrival } from '../hooks/useFocusOnArrival';
import { ApiError } from '../services/http';
import type { SessionUser } from '../services/session';
import { validateEmail } from '../services/validation';

interface EmailSignInScreenProps {
  onBack: () => void;
  /** The screen Back leads to. */
  backLabel?: string;
  onSuccess: (user: SessionUser) => void;
  onForgotPassword: () => void;
  onUseAnotherMethod: () => void;
  onCreateAccount: () => void;
  /** A confirmation to show on top, e.g. after a password reset. */
  successNotice?: string | null;
}

const INVALID_LOGIN = 'Incorrect email or password.';

export const EmailSignInScreen: React.FC<EmailSignInScreenProps> = ({
  onBack,
  backLabel,
  onSuccess,
  onForgotPassword,
  onUseAnotherMethod,
  onCreateAccount,
  successNotice,
}) => {
  const styles = useStyles();
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useFocusOnArrival(emailRef);

  const submit = async () => {
    if (busy) return;
    const emailProblem = validateEmail(email);
    setEmailError(emailProblem);
    setFormError(null);
    if (emailProblem) return;
    if (!password) {
      setFormError('Enter your password.');
      return;
    }
    setBusy(true);
    try {
      onSuccess(await signInWithEmail(email, password));
    } catch (err) {
      // 401 gets one deliberately vague message: it must not reveal whether the email exists.
      setFormError(
        err instanceof ApiError
          ? err.status === 401
            ? INVALID_LOGIN
            : err.message
          : 'Something went wrong. Please try again.',
      );
      setBusy(false);
    }
  };

  return (
    <ScreenWrapper>
      {/* Top Branding (Swippe + YOUR EVERYDAY ADVANTAGE) + Nav back to Sign-in options */}
      <AppHeader onBack={onBack} backLabel={backLabel} />

      {/* Screen Title */}
      <View style={styles.titleSection}>
        <Text style={styles.titleText}>Sign in with email</Text>
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitleText}>
        Your next great find is waiting. Let&apos;s get you back to your savings.
      </Text>

      {successNotice ? <FormMessage tone="success" message={successNotice} style={styles.notice} /> : null}

      {/* Form Fields */}
      <View style={styles.formContainer}>
        <Input
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setEmailError(undefined);
            setFormError(null);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={emailError}
        />

        <Input
          ref={passwordRef}
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setFormError(null);
          }}
          isPassword
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          maxLength={72}
        />

        {/* Forgot password link */}
        <TouchableOpacity
          onPress={onForgotPassword}
          activeOpacity={0.7}
          style={styles.forgotPasswordContainer}
          accessibilityRole="link"
          accessibilityLabel="Forgot password"
        >
          <Text style={styles.forgotPasswordText}>Forgot password?</Text>
        </TouchableOpacity>
      </View>

      {formError ? <FormMessage tone="error" message={formError} style={styles.notice} /> : null}

      {/* Primary Sign In Button */}
      <View style={styles.actionSection}>
        <Button
          label="Sign in"
          showArrow
          variant="primary"
          loading={busy}
          onPress={submit}
        />

        {/* Use another sign-in method link */}
        <Button
          label="Use another sign-in method"
          variant="text"
          onPress={onUseAnotherMethod}
          textStyle={styles.useAnotherMethodText}
        />
      </View>

      {/* Bottom Info Banner */}
      <CalloutCard
        iconName="bookmark"
        title="Your favourites are waiting."
        subtitle="Saved items and shopping lists will be right here."
        style={styles.callout}
      />

      {/* Bottom Create Account Link */}
      <View style={styles.bottomLinkContainer}>
        <Text style={styles.bottomPrompt}>
          New to Swippe?{' '}
          <Text style={styles.createAccountLink} onPress={onCreateAccount} accessibilityRole="link">
            Create an account
          </Text>
        </Text>
      </View>
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
  notice: {
    marginBottom: spacing.md,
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
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: spacing.xs,
    paddingVertical: spacing.xs,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  actionSection: {
    marginTop: spacing.md,
    gap: 6,
  },
  useAnotherMethodText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  callout: {
    marginTop: spacing.xl,
  },
  bottomLinkContainer: {
    marginTop: spacing['3xl'],
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  bottomPrompt: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.primaryDark,
  },
  createAccountLink: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
}));
