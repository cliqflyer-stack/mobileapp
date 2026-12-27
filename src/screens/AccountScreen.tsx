import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SettingsGroup } from '../components/settings/SettingsGroup';
import { SettingsRow } from '../components/settings/SettingsRow';
import { AppHeader, Button, FormMessage, ScreenWrapper } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useSearchHistory } from '../context/SearchHistoryContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useInterFonts } from '../hooks/useInterFonts';
import { usePriceAlertsSwitch } from '../hooks/usePriceAlertsSwitch';
import { confirmAction } from '../services/feedback';
import { clearRecentSearches } from '../services/recentSearches';
import { APP_VERSION, canEmailSupport, emailSupport } from '../services/support';
import { createThemedStyles, radii, settings, spacing, useTheme } from '../theme';

interface AccountScreenProps {
  cityName?: string;
  onChangeCity: () => void;
  onSignIn: () => void;
  onCreateAccount: () => void;
  /** Shows the first-time tour again. */
  onTakeTour: () => void;
  onHelp: () => void;
  onAbout: () => void;
  onAppearance: () => void;
  onDeleteAccount: () => void;
}

type Task = 'signOut' | 'searches' | 'list';

/** Account & settings. Guests see everything that also works without an account. */
export const AccountScreen: React.FC<AccountScreenProps> = ({
  cityName,
  onChangeCity,
  onSignIn,
  onCreateAccount,
  onTakeTour,
  onHelp,
  onAbout,
  onAppearance,
  onDeleteAccount,
}) => {
  const styles = useStyles();
  const { scheme } = useTheme();
  const fonts = useInterFonts();
  const { status, user, signOut, sessionExpired } = useAuth();
  const searchHistory = useSearchHistory();
  const { clearTyped } = useShoppingList();
  const [busy, setBusy] = useState<Task | null>(null);
  const [notice, setNotice] = useState<{ task: Task; tone: 'success' | 'error'; message: string } | null>(null);

  const signedIn = status === 'signedIn' && user !== null;
  const alerts = usePriceAlertsSwitch(signedIn);
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  /** Runs one task at a time and shows how it went under its row. A null message says nothing. */
  const run = async (task: Task, work: () => Promise<string | null>) => {
    if (busy) return;
    setNotice(null);
    setBusy(task);
    try {
      const message = await work();
      if (message) setNotice({ task, tone: 'success', message });
    } catch {
      setNotice({ task, tone: 'error', message: 'Something went wrong. Please try again.' });
    }
    setBusy(null);
  };

  const askToSignOut = async () => {
    const sure = await confirmAction(
      'Log out?',
      'Your saved city stays on this device. Sign in again anytime to pick up where you left off.',
      'Log out',
    );
    if (!sure) return;
    // The device is signed out first; the server-side revoke is best effort inside signOut.
    await run('signOut', async () => {
      await signOut();
      return null;
    });
  };

  const askToClearSearches = async () => {
    const sure = await confirmAction(
      'Clear search history?',
      signedIn
        ? 'This removes your recent searches from this phone and your SwippeAI history from all your devices.'
        : 'This removes your recent searches and your SwippeAI history from this phone.',
      'Clear',
    );
    if (!sure) return;
    await run('searches', async () => {
      await clearRecentSearches();
      // When this fails, the history has already said so.
      return (await searchHistory.clear()) ? 'Search history cleared.' : null;
    });
  };

  const askToClearList = async () => {
    const sure = await confirmAction(
      'Clear shopping list history?',
      'Swippe forgets the item names you typed before on this phone. Your current list stays.',
      'Clear',
    );
    if (!sure) return;
    await run('list', async () => {
      await clearTyped();
      return 'Shopping list history cleared.';
    });
  };

  const noticeFor = (task: Task) =>
    notice?.task === task ? <FormMessage tone={notice.tone} message={notice.message} style={styles.notice} /> : null;

  return (
    <ScreenWrapper
      clearsTabBar
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <AppHeader caption="Your preferences" />
        </View>
      }
    >
      {signedIn ? (
        <>
          <View style={styles.profile} accessible>
            <View style={styles.avatar}>
              <Text style={[styles.avatarText, fonts.bold]}>{initial}</Text>
            </View>
            <View style={styles.profileText}>
              <Text style={[styles.name, fonts.semiBold]} numberOfLines={1}>
                {user.name || 'Swippe shopper'}
              </Text>
              <Text style={[styles.email, fonts.regular]} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          </View>
          <SettingsGroup title="My account">
            <SettingsRow
              icon="log-out"
              title="Log out"
              subtitle="Sign out of Swippe on this device"
              danger="all"
              busy={busy === 'signOut'}
              onPress={() => void askToSignOut()}
            />
          </SettingsGroup>
          {noticeFor('signOut')}
        </>
      ) : (
        <View style={styles.guest}>
          {sessionExpired ? (
            <FormMessage
              tone="info"
              message="Your session ended. Sign in again to get your lists and favourites back."
            />
          ) : null}
          <Text style={[styles.guestTitle, fonts.bold]} accessibilityRole="header">
            You’re browsing as a guest
          </Text>
          <Text style={[styles.guestBody, fonts.regular]}>
            Sign in to keep your shopping list, watch list and searches on all your devices.
          </Text>
          <Button label="Sign in" onPress={onSignIn} shape="card" />
          <Button label="Create an account" variant="outline" onPress={onCreateAccount} shape="card" />
        </View>
      )}

      <SettingsGroup title="Location">
        <SettingsRow
          icon="map-pin"
          title="Location"
          subtitle={cityName ?? 'Choose a city'}
          value="Change"
          onPress={onChangeCity}
        />
      </SettingsGroup>

      {alerts.available ? (
        <SettingsGroup title="Notifications">
          <SettingsRow
            icon="bell"
            title="Price drop alerts"
            subtitle="On this phone, for products with the bell on"
            on={alerts.on}
            busy={alerts.busy}
            onPress={() => void alerts.toggle()}
          />
        </SettingsGroup>
      ) : null}

      <SettingsGroup title="Appearance">
        <SettingsRow
          icon={scheme === 'dark' ? 'moon' : 'sun'}
          title="Theme"
          subtitle={scheme === 'dark' ? 'Dark' : 'Light'}
          onPress={onAppearance}
        />
      </SettingsGroup>

      <SettingsGroup title="Search history">
        <SettingsRow
          icon="search"
          title="Clear search history"
          subtitle="Remove your recent and SwippeAI searches"
          danger="title"
          busy={busy === 'searches'}
          onPress={() => void askToClearSearches()}
        />
      </SettingsGroup>
      {noticeFor('searches')}

      <SettingsGroup title="Shopping list">
        <SettingsRow
          icon="list-checks"
          title="Clear shopping list history"
          subtitle="Forget the item names you typed before"
          danger="title"
          busy={busy === 'list'}
          onPress={() => void askToClearList()}
        />
      </SettingsGroup>
      {noticeFor('list')}

      <SettingsGroup title="Getting started">
        <SettingsRow
          icon="compass"
          title="Start the tour again"
          subtitle="A quick look at the main features"
          onPress={onTakeTour}
        />
      </SettingsGroup>

      <SettingsGroup title="Contact">
        <SettingsRow
          icon="circle-help"
          title="Help & support"
          subtitle={canEmailSupport ? 'Quick answers, or email us' : 'Answers to common questions'}
          onPress={onHelp}
        />
        {canEmailSupport ? (
          <SettingsRow
            icon="message-square"
            title="Share your feedback"
            subtitle="Tell us what you think"
            role="link"
            onPress={() => void emailSupport('Feedback about Swippe')}
          />
        ) : null}
      </SettingsGroup>

      {signedIn ? (
        <SettingsGroup title="My data">
          <SettingsRow
            icon="trash-2"
            title="Delete my account"
            subtitle="Permanently remove your data"
            danger="all"
            onPress={onDeleteAccount}
          />
        </SettingsGroup>
      ) : null}

      <SettingsGroup title="About">
        <SettingsRow title="Version" value={APP_VERSION} />
        <SettingsRow title="Legal" onPress={onAbout} />
      </SettingsGroup>
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
  header: { paddingHorizontal: settings.gutter },
  content: { paddingHorizontal: settings.gutter },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
    padding: spacing.lg,
  },
  avatar: {
    width: settings.avatar,
    height: settings.avatar,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: settings.type.section, color: colors.textOnLime },
  profileText: { flex: 1, gap: 2 },
  name: { fontSize: settings.type.name, color: colors.textInverse },
  email: { fontSize: settings.type.small, color: colors.textInverse },
  guest: { backgroundColor: colors.surfaceWhite, borderRadius: radii.xl, padding: spacing.xl, gap: spacing.sm },
  guestTitle: { fontSize: settings.type.section, color: colors.primaryDark },
  guestBody: {
    fontSize: settings.type.body,
    lineHeight: 19,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  notice: { marginTop: spacing.md },
}));
