import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { createThemedStyles, spacing } from '../theme';
import {
  AppHeader,
  Button,
  CalloutCard,
  FormMessage,
  ScreenWrapper,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { openPrivacyPolicy, openTerms } from '../services/support';
import { ApiError } from '../services/http';
import type { SessionUser } from '../services/session';

interface SignInOptionsScreenProps {
  onBack: () => void;
  /** The screen Back leads to. */
  backLabel?: string;
  /** The person signed in with Google. */
  onSuccess: (user: SessionUser) => void;
  onContinueWithEmail: () => void;
  onNotNow: () => void;
  onCreateAccount: () => void;
}

export const SignInOptionsScreen: React.FC<SignInOptionsScreenProps> = ({
  onBack,
  backLabel,
  onSuccess,
  onContinueWithEmail,
  onNotNow,
  onCreateAccount,
}) => {
  const styles = useStyles();
  const { signInWithGoogle, googleAvailable } = useAuth();
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    if (googleBusy) return;
    setError(null);
    setGoogleBusy(true);
    try {
      const user = await signInWithGoogle();
      if (user) onSuccess(user);
      else setGoogleBusy(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Google sign-in failed. Please try again.');
      setGoogleBusy(false);
    }
  };

  return (
    <ScreenWrapper>
      {/* Top Branding (Swippe + YOUR EVERYDAY ADVANTAGE) + Nav back to Welcome */}
      <AppHeader onBack={onBack} backLabel={backLabel} />

      {/* Main Heading */}
      <View style={styles.titleSection}>
        <Text style={styles.titleText}>Good to see you again.</Text>
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitleText}>
        Sign in to keep your favourite deals, shopping lists and clever finds together.
      </Text>

      {/* Info Callout Card with Bookmark Ribbon Icon */}
      <CalloutCard
        iconName="bookmark"
        title="Your savings, all in one place."
        subtitle="Pick up right where you left off."
        style={styles.callout}
      />

      {/* Social & Email Buttons Stack. Facebook and Apple are shown but switched off for now. */}
      <View style={styles.buttonsStack}>
        <Button
          label="Continue with Facebook"
          accessibilityLabel="Continue with Facebook, coming soon"
          variant="social"
          socialType="facebook"
          disabled
          onPress={() => undefined}
        />

        <Button
          label="Continue with Google"
          variant="social"
          socialType="google"
          loading={googleBusy}
          disabled={!googleAvailable}
          onPress={google}
        />

        <Button
          label="Continue with Apple"
          accessibilityLabel="Continue with Apple, coming soon"
          variant="social"
          socialType="apple"
          disabled
          onPress={() => undefined}
        />

        <Button
          label="Continue with email"
          variant="social"
          socialType="email"
          disabled={googleBusy}
          onPress={onContinueWithEmail}
        />
      </View>

      {error ? <FormMessage tone="error" message={error} style={styles.formMessage} /> : null}

      {/* Not now link */}
      <View style={styles.notNowContainer}>
        <Button
          label="Not now"
          variant="text"
          onPress={onNotNow}
          textStyle={styles.notNowText}
        />
      </View>

      {/* Legal terms disclaimer */}
      <Text style={styles.termsText}>
        By continuing, you agree to our{' '}
        <Text style={styles.linkText} onPress={() => void openTerms()} accessibilityRole="link">
          Terms
        </Text>{' '}
        and{' '}
        <Text style={styles.linkText} onPress={() => void openPrivacyPolicy()} accessibilityRole="link">
          Privacy Policy
        </Text>
        .
      </Text>

      {/* Bottom Create Account Link */}
      <View style={styles.bottomLinkContainer}>
        <Text style={styles.bottomPrompt}>
          New to Swippe?{' '}
          <Text style={styles.createAccountLink} onPress={onCreateAccount}>
            Create an account
          </Text>
        </Text>
      </View>
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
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
    marginBottom: spacing.md,
  },
  callout: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  buttonsStack: {
    gap: 4,
  },
  notNowContainer: {
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  notNowText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  termsText: {
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: spacing.sm,
    color: colors.textMutedDark,
  },
  linkText: {
    color: colors.primaryDark,
    textDecorationLine: 'underline',
    fontWeight: '600',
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
