import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { Icon } from '../components/ui/Icon';
import { createThemedStyles, spacing, useTheme, iconSizes } from '../theme';
import {
  AppHeader,
  Button,
  Input,
  CalloutCard,
  FormMessage,
  ScreenWrapper,
} from '../components/ui';
import { useFocusOnArrival } from '../hooks/useFocusOnArrival';
import { authApi } from '../services/authApi';
import { ApiError } from '../services/http';
import { validateEmail } from '../services/validation';

interface ForgotPasswordScreenProps {
  onBack: () => void;
  onBackToSignIn: () => void;
}

const RESEND_COOLDOWN_SECONDS = 30;

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onBack,
  onBackToSignIn,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useFocusOnArrival(emailRef);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async () => {
    if (busy || cooldown > 0) return;
    const problem = validateEmail(email);
    setEmailError(problem);
    setFormError(null);
    if (problem) return;
    setBusy(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenWrapper>
      {/* Top Branding (Swippe + YOUR EVERYDAY ADVANTAGE) + Nav back to Email sign-in */}
      <AppHeader onBack={onBack} backLabel="Email sign-in" />

      {/* Screen Title */}
      <View style={styles.titleSection}>
        <Text style={styles.titleText}>A fresh start.</Text>
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitleText}>
        Forgot your password? No worries. We&apos;ll help you get back to your account.
      </Text>

      {/* Hero Visual Card with Centered Mail Badge */}
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <Icon name="mail" size={iconSizes.hero} color={colors.textOnLime} />
        </View>
        <Text style={styles.heroCardText}>
          Enter the email you use for <Text style={styles.boldBrand}>Swippe</Text>. We&apos;ll send you a link to reset your password.
        </Text>
      </View>

      {/* Form Field */}
      <View style={styles.formContainer}>
        <Input
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setEmailError(undefined);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={submit}
          error={emailError}
          maxLength={254}
        />
      </View>

      {/* The same wording whether or not the email has an account, so it can't be used to find out. */}
      {sent ? (
        <FormMessage
          tone="success"
          message="If an account exists for that email, we've sent a reset link. It expires in 30 minutes."
          style={styles.message}
        />
      ) : null}
      {formError ? <FormMessage tone="error" message={formError} style={styles.message} /> : null}

      {/* Action Button */}
      <View style={styles.actionSection}>
        <Button
          label={cooldown > 0 ? `Resend in ${cooldown}s` : sent ? 'Resend reset link' : 'Send reset link'}
          accessibilityLabel={cooldown > 0 ? `Resend reset link, available in ${cooldown} seconds` : undefined}
          showArrow
          variant="primary"
          loading={busy}
          disabled={cooldown > 0}
          onPress={submit}
        />
      </View>

      {/* Info Notice Banner */}
      <CalloutCard
        iconName="inbox"
        title="Keep an eye on your inbox."
        subtitle="Can't find the email? Check your spam or junk folder, too."
        style={styles.callout}
      />

      {/* Bottom Back to Sign In Link */}
      <View style={styles.bottomLinkContainer}>
        <Text style={styles.bottomPrompt}>
          Remember your password?{' '}
          <Text style={styles.backLink} onPress={onBackToSignIn} accessibilityRole="link">
            Back to sign in
          </Text>
        </Text>
      </View>
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
  message: {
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
    marginBottom: spacing.lg,
  },
  heroCard: {
    backgroundColor: colors.sageContainer,
    borderRadius: 28,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  heroBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  heroCardText: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
    color: colors.primaryDark,
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
  },
  boldBrand: {
    fontWeight: '800',
  },
  formContainer: {
    marginTop: spacing.lg,
  },
  actionSection: {
    marginTop: spacing.lg,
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
  backLink: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
}));
