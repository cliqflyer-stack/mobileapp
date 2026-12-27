import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '../components/ui/Icon';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { Button, FormMessage, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useFavoriteStores } from '../context/FavoriteStoresContext';
import { useInterFonts } from '../hooks/useInterFonts';
import { ApiError } from '../services/http';
import { createThemedStyles, radii, settings, spacing, useTheme } from '../theme';

interface DeleteAccountScreenProps {
  onBack: () => void;
  onDeleted: () => void;
}

export const DeleteAccountScreen: React.FC<DeleteAccountScreenProps> = ({ onBack, onDeleted }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { user, confirmWithGoogle, deleteAccount } = useAuth();
  const favorites = useFavoriteStores();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Older profiles do not say; the server refuses a password that does not exist.
  const withPassword = user?.hasPassword !== false;

  const submit = async () => {
    if (busy) return;
    setError(null);
    if (withPassword && !password) {
      setPasswordError('Enter your password to continue.');
      return;
    }
    setBusy(true);
    try {
      const proof = withPassword ? { password } : await confirmWithGoogle();
      if (proof) {
        await deleteAccount(proof);
        favorites.clear();
        onDeleted();
        return;
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') setPasswordError(err.message);
      else setError(err instanceof ApiError ? err.message : 'Something went wrong. Your account was not deleted.');
    }
    setBusy(false);
  };

  return (
    <SettingsScreen title="Delete my account" subtitle="Please review this before you continue." onBack={onBack}>
      {user ? (
        <>
          <View style={styles.warning}>
            <Icon name="trash-2" color={colors.danger} />
            <Text style={[styles.warningTitle, fonts.bold]}>This can’t be undone.</Text>
            <Text style={[styles.warningText, fonts.regular]}>
              Deleting your account permanently removes your account and everything saved with it.
            </Text>
          </View>

          <View style={styles.card} accessible>
            <Text style={[styles.tag, fonts.semiBold]}>ACCOUNT TO DELETE</Text>
            <Text style={[styles.email, fonts.semiBold]}>{user.email}</Text>
          </View>

          <Text style={[styles.heading, fonts.bold]} accessibilityRole="header">
            Before you decide
          </Text>
          <Text style={[styles.text, fonts.regular]}>
            You’ll lose your shopping list, watch list and search history on all your devices, and the favourite stores on
            this phone. If you share your shopping list, the others keep it.
          </Text>
          <Text style={[styles.text, fonts.regular]}>
            If you only want to clear your history, you can do that in Account & settings and keep your account.
          </Text>

          {withPassword ? (
            <Input
              label="Your password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setPasswordError(undefined);
                setError(null);
              }}
              isPassword
              autoComplete="current-password"
              textContentType="password"
              maxLength={72}
              error={passwordError}
              accessibilityLabel="Your password"
              containerStyle={styles.password}
            />
          ) : (
            <Text style={[styles.text, fonts.regular]}>We’ll ask you to confirm with your Google account.</Text>
          )}

          {error ? <FormMessage tone="error" message={error} style={styles.error} /> : null}

          <View style={styles.actions}>
            <Button label="Keep account" onPress={onBack} disabled={busy} shape="card" />
            <Button label="Delete my account" onPress={() => void submit()} loading={busy} variant="danger" shape="card" />
          </View>
        </>
      ) : (
        <FormMessage tone="info" message="You’re signed out. Sign in to delete your account." />
      )}
    </SettingsScreen>
  );
};

const useStyles = createThemedStyles((colors) => ({
  warning: { backgroundColor: colors.dangerTint, borderRadius: radii.xl, padding: spacing.xl, gap: spacing.sm },
  warningTitle: { fontSize: settings.type.section, color: colors.danger },
  warningText: { fontSize: settings.type.body, lineHeight: 19, color: colors.primaryDark },
  card: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  tag: { fontSize: settings.type.tag, color: colors.textMutedDark },
  email: { fontSize: settings.type.row, color: colors.primaryDark },
  heading: { fontSize: settings.type.section, color: colors.primaryDark, marginTop: spacing.xl },
  text: { fontSize: settings.type.body, lineHeight: 19, color: colors.textSecondary, marginTop: spacing.sm },
  password: { marginTop: spacing.lg },
  error: { marginTop: spacing.md },
  actions: { marginTop: spacing.lg, gap: spacing.xs },
}));
