import React, { useRef, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { Icon } from '../components/ui/Icon';
import { createThemedStyles, spacing, useTheme, iconSizes } from '../theme';
import { AppHeader, Button, Input, CalloutCard, FormMessage, ScreenWrapper } from '../components/ui';
import { useFocusOnArrival } from '../hooks/useFocusOnArrival';
import { authApi } from '../services/authApi';
import { ApiError } from '../services/http';
import { validateNewPassword } from '../services/validation';

interface ResetPasswordScreenProps {
  /** The one-time token from the emailed link. */
  token: string;
  onBack: () => void;
  onDone: () => void;
  onRequestNewLink: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  token,
  onBack,
  onDone,
  onRequestNewLink,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [linkExpired, setLinkExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useFocusOnArrival(passwordRef);

  const submit = async () => {
    if (busy) return;
    const p = validateNewPassword(password);
    const c = confirm !== password ? 'Passwords do not match.' : undefined;
    setPasswordError(p);
    setConfirmError(c);
    setFormError(null);
    if (p || c) return;
    setBusy(true);
    try {
      await authApi.resetPassword(token, password);
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RESET_TOKEN_INVALID') setLinkExpired(true);
      else setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <ScreenWrapper>
      <AppHeader onBack={onBack} backLabel="Email sign-in" />

      <View style={styles.titleSection}>
        <Text style={styles.titleText}>Choose a new password.</Text>
      </View>

      <Text style={styles.subtitleText}>
        Pick something you haven&apos;t used before. You&apos;ll be signed out everywhere else.
      </Text>

      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <Icon name="lock" size={iconSizes.hero} color={colors.textOnLime} />
        </View>
        <Text style={styles.heroCardText}>Use at least 8 characters.</Text>
      </View>

      {linkExpired ? (
        <>
          <FormMessage
            tone="error"
            message="This reset link has expired or was already used. Request a new one to continue."
            style={styles.message}
          />
          <View style={styles.actionSection}>
            <Button
              label="Request a new link"
              variant="primary"
              showArrow
              onPress={onRequestNewLink}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.formContainer}>
            <Input
              ref={passwordRef}
              label="New password"
              placeholder="Create a new password"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setPasswordError(undefined);
              }}
              isPassword
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
              error={passwordError}
              maxLength={72}
            />
            <Input
              ref={confirmRef}
              label="Confirm password"
              placeholder="Repeat the new password"
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                setConfirmError(undefined);
              }}
              isPassword
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={submit}
              error={confirmError}
              maxLength={72}
            />
          </View>

          {formError ? <FormMessage tone="error" message={formError} style={styles.message} /> : null}

          <View style={styles.actionSection}>
            <Button
              label="Update password"
              showArrow
              variant="primary"
              loading={busy}
              onPress={submit}
            />
          </View>
        </>
      )}

      <CalloutCard
        iconName="shield-check"
        title="Didn't ask for this?"
        subtitle="You can ignore the email. Your password stays the same until you save a new one."
        style={styles.callout}
      />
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
