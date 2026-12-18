import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radii, spacing } from '../theme';
import { AppHeader, Button, FormMessage, ScreenWrapper } from '../components/ui';
import { useAuth } from '../context/AuthContext';

interface AccountScreenProps {
  cityName?: string;
  onChangeCity: () => void;
  onSignIn: () => void;
  onCreateAccount: () => void;
}

/** Asks before signing out. Alert.alert has no web implementation, so web uses confirm. */
function confirmSignOut(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm('Sign out of Swippe on this device?'));
  }
  return new Promise((resolve) => {
    Alert.alert(
      'Sign out?',
      'Your saved city stays on this device. Sign in again anytime to pick up where you left off.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Sign out', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export const AccountScreen: React.FC<AccountScreenProps> = ({
  cityName,
  onChangeCity,
  onSignIn,
  onCreateAccount,
}) => {
  const { status, user, signOut, sessionExpired } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedIn = status === 'signedIn' && user;
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  const onSignOutPress = async () => {
    if (busy || !(await confirmSignOut())) return;
    setError(null);
    setBusy(true);
    try {
      // The device is signed out first; the server-side revoke is best effort inside signOut.
      await signOut();
      setBusy(false);
    } catch {
      setError("We couldn't sign you out. Please try again.");
      setBusy(false);
    }
  };

  return (
    <View style={styles.outer}>
      <ScreenWrapper>
        <AppHeader showLogo={false} title="ACCOUNT" rightAction="none" />

        {signedIn ? (
          <>
            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initial}</Text>
              </View>
              <View style={styles.profileText}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.name || 'Swippe shopper'}
                </Text>
                <Text style={styles.email} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.row}
              onPress={onChangeCity}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Change location, currently ${cityName ?? 'not set'}`}
            >
              <Feather name="map-pin" size={20} color={colors.primaryDark} />
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Location</Text>
                <Text style={styles.rowSubtitle}>{cityName ?? 'Choose a city'}</Text>
              </View>
              <Feather name="chevron-right" size={20} color={colors.textMutedDark} />
            </TouchableOpacity>

            {error ? <FormMessage tone="error" message={error} style={styles.message} /> : null}

            <Button
              label="Sign out"
              accessibilityLabel="Sign out of Swippe"
              variant="outline"
              iconName="log-out-outline"
              loading={busy}
              onPress={onSignOutPress}
              style={styles.signOutButton}
              textStyle={styles.signOutText}
            />
          </>
        ) : (
          <View style={styles.guestCard}>
            {sessionExpired ? (
              <FormMessage
                tone="info"
                message="Your session ended. Sign in again to get your lists and favourites back."
              />
            ) : null}
            <Text style={styles.guestTitle}>You&apos;re browsing as a guest.</Text>
            <Text style={styles.guestBody}>
              Sign in to keep your favourite deals, shopping lists and clever finds together.
            </Text>
            <Button label="Sign in" variant="primary" onPress={onSignIn} style={styles.guestButton} />
            <Button label="Create an account" variant="outline" onPress={onCreateAccount} />
          </View>
        )}

        <View style={styles.dockSpacer} />
      </ScreenWrapper>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  profileText: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  email: {
    fontSize: 13,
    color: colors.textMutedDark,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.md,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  rowSubtitle: {
    fontSize: 12,
    color: colors.textMutedDark,
    marginTop: 2,
  },
  message: {
    marginTop: spacing.md,
  },
  signOutButton: {
    marginTop: spacing.xl,
    borderColor: colors.error,
  },
  signOutText: {
    color: colors.error,
  },
  guestCard: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    padding: spacing.xl,
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  guestBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  guestButton: {
    marginBottom: spacing.xs,
  },
  dockSpacer: {
    height: 96,
  },
});
