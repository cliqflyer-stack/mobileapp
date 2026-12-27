import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedStatusBar } from '../components/ui/ThemedStatusBar';
import { HeaderButton, TitleHeader } from '../components/ui/AppHeader';
import { AddItemBar } from '../components/list/AddItemBar';
import { AcceptInviteSheet } from '../components/list/AcceptInviteSheet';
import { ListTab, ListTabs } from '../components/list/ListTabs';
import { ShareListSheet } from '../components/list/ShareListSheet';
import { ShoppingList } from '../components/list/ShoppingList';
import { WatchList } from '../components/list/WatchList';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { ScreenFocusContext, useTabBarOptions } from '../components/ui/TabBarHost';
import { useShoppingList } from '../context/ShoppingListContext';
import { useWatchlist } from '../context/WatchlistContext';
import { useWatchWords } from '../context/WatchWordsContext';
import type { DealFilters, DealOffer } from '../data/dealData';
import type { ListTarget } from '../data/listData';
import { useInterFonts } from '../hooks/useInterFonts';
import { useListSharing } from '../hooks/useListSharing';
import { confirmAction } from '../services/feedback';
import type { ListPerson } from '../services/sharingApi';
import { createThemedStyles, iconSizes, lists, spacing, useTheme } from '../theme';
import { Icon } from '../components/ui/Icon';

interface ListScreenProps {
  cityId?: string;
  /** Held by the app, so that coming back from a flyer shows the same list. */
  tab: ListTab;
  onTabChange: (tab: ListTab) => void;
  onSignIn: () => void;
  onOpenProduct: (flyerId: string, productId: string) => void;
  onOpenDeal: (productId: string, flyerId: string, offer: DealOffer) => void;
  /** The results page for a watched word, with its settings. */
  onSeeDeals: (word: string, filters: DealFilters) => void;
  onEditFavorites: () => void;
  /** The store's current flyers. */
  onOpenStore: (merchantId: string, name: string) => void;
  /** Explore, with the search field ready to type in. */
  onSearch: () => void;
  onBrowse: () => void;
  /** From an invitation link, until it is accepted or turned down. */
  inviteToken: string | null;
  onInviteDone: () => void;
  /** The help page, on how sharing a list works. */
  onLearnSharing: () => void;
}

/** "Shared with Ann and Bob", or with the number of people when there are more. */
function sharedWith(people: readonly ListPerson[]): string {
  const [first, second, ...more] = people.filter((person) => !person.isYou).map((person) => person.name);
  if (!second) return `Shared with ${first}`;
  return more.length === 0 ? `Shared with ${first} and ${second}` : `Shared with ${first} and ${more.length + 1} others`;
}

/** The List tab: the shopping list (Figma 8:28998) and the watch list (Figma 8:29085). */
export const ListScreen: React.FC<ListScreenProps> = ({
  cityId,
  tab,
  onTabChange,
  onSignIn,
  onOpenProduct,
  onOpenDeal,
  onSeeDeals,
  onEditFavorites,
  onOpenStore,
  onSearch,
  onBrowse,
  inviteToken,
  onInviteDone,
  onLearnSharing,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  // False in the frozen copy of this screen while it is being left, which must not keep a sheet open.
  const onShow = useContext(ScreenFocusContext);
  const bottomSpace = useTabBarClearance() + spacing['2xl'];
  const { refresh: refreshList } = useShoppingList();
  const { refresh: refreshWatches, signedIn, items: watches } = useWatchlist();
  const { refresh: refreshWords, words } = useWatchWords();
  const { sharing, setSharing, refresh: refreshSharing } = useListSharing(onShow && tab === 'shopping');
  const isShared = (sharing?.people.length ?? 0) > 1;
  const [shareOpen, setShareOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  /** Where a typed item goes; null while the field is closed. */
  const [addTo, setAddTo] = useState<ListTarget | null>(null);
  const closeAdd = useCallback(() => setAddTo(null), []);
  const adding = tab === 'shopping' ? addTo : null;
  useTabBarOptions({ hidden: adding !== null });

  // Offers begin and end while the app is open, so each visit asks again.
  useEffect(() => {
    if (tab === 'shopping') {
      void refreshList();
      return;
    }
    void refreshWatches();
    void refreshWords();
  }, [tab, refreshList, refreshWatches, refreshWords]);

  const changeTab = (next: ListTab) => {
    setEditing(false);
    closeAdd();
    onTabChange(next);
  };

  const openShare = async () => {
    if (signedIn) {
      setShareOpen(true);
      return;
    }
    const goOn = await confirmAction(
      'Sign in to share your list',
      'Sharing needs an account, so that you both see the same list.',
      'Sign in',
      'default',
    );
    if (goOn) onSignIn();
  };

  const tabs = <ListTabs active={tab} onChange={changeTab} />;
  const canEdit = watches.length > 0 || words.length > 0;

  // Stays in place while the list under it scrolls.
  const topRow =
    tab === 'shopping' ? (
      <View style={styles.headerRow}>
        <BrandLogo height={32} />
        <View style={styles.actions}>
          <HeaderButton icon="plus" onPress={onSearch} accessibilityLabel="Find a product to add" />
          <HeaderButton
            icon="user-round-plus"
            onPress={() => void openShare()}
            accessibilityLabel="Share the shopping list"
          />
          <HeaderButton
            icon="bell"
            onPress={() => changeTab('watch')}
            accessibilityLabel="Price drops"
            edge="right"
          />
        </View>
      </View>
    ) : (
      <TitleHeader
        pinned
        title="Watch list"
        onBack={() => changeTab('shopping')}
        backAccessibilityLabel="Back to the shopping list"
        right={
          !canEdit ? undefined : editing ? (
            <TouchableOpacity
              onPress={() => setEditing(false)}
              activeOpacity={0.7}
              style={styles.doneButton}
              accessibilityRole="button"
              accessibilityLabel="Finish editing"
            >
              <Text style={[styles.done, fonts.semiBold]}>Done</Text>
            </TouchableOpacity>
          ) : (
            <HeaderButton
              icon="ellipsis"
              onPress={() => setEditing(true)}
              accessibilityLabel="Edit the watch list"
              edge="right"
            />
          )
        }
      />
    );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ThemedStatusBar />
      {topRow}
      {tab === 'shopping' ? (
        <ShoppingList
          bottomSpace={bottomSpace}
          signedIn={signedIn}
          onSignIn={onSignIn}
          onOpenProduct={onOpenProduct}
          onAddItem={setAddTo}
          onOpenStore={onOpenStore}
          onBrowse={onBrowse}
          header={
            <>
              {tabs}
              {sharing && isShared ? (
                <TouchableOpacity
                  onPress={() => setShareOpen(true)}
                  activeOpacity={0.7}
                  style={styles.shared}
                  accessibilityRole="button"
                  accessibilityHint="Shows who is on the list"
                >
                  <Icon name="user-round" size={iconSizes.small} color={colors.primary} />
                  <Text style={[styles.sharedText, fonts.semiBold]} numberOfLines={2}>
                    {sharedWith(sharing.people)}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          }
        />
      ) : (
        <WatchList
          bottomSpace={bottomSpace}
          editing={editing && canEdit}
          cityId={cityId}
          onSignIn={onSignIn}
          onOpenProduct={onOpenProduct}
          onOpenDeal={onOpenDeal}
          onSeeDeals={onSeeDeals}
          onEditFavorites={onEditFavorites}
          onFindProduct={onSearch}
          header={
            <View style={styles.watchHeader}>
              <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
                Wait for the good price.
              </Text>
              {tabs}
            </View>
          }
        />
      )}
      <ShareListSheet
        visible={onShow && shareOpen}
        sharing={sharing}
        onClose={() => setShareOpen(false)}
        onLearnMore={onLearnSharing}
        onChanged={refreshSharing}
      />
      {onShow && inviteToken ? (
        <AcceptInviteSheet
          key={inviteToken}
          token={inviteToken}
          signedIn={signedIn}
          onSignIn={onSignIn}
          onAccepted={async (next) => {
            setSharing(next);
            await refreshList();
            onInviteDone();
          }}
          onClose={onInviteDone}
          onLearnMore={onLearnSharing}
        />
      ) : null}
      {adding ? <AddItemBar target={adding} onTargetChange={setAddTo} onClose={closeAdd} /> : null}
    </SafeAreaView>
  );
};

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: lists.gutter,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  shared: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: lists.touch,
    maxWidth: '100%',
    marginTop: spacing.xs,
    marginBottom: -spacing.sm,
  },
  sharedText: {
    flexShrink: 1,
    fontSize: lists.type.body,
    color: colors.primary,
  },
  iconButton: {
    minWidth: lists.touch,
    height: lists.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButton: {
    minWidth: lists.touch,
    height: lists.touch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  watchHeader: {
    marginBottom: spacing.xl,
  },
  done: {
    fontSize: lists.type.body,
    color: colors.primary,
  },
  title: {
    marginBottom: spacing.lg,
    fontSize: lists.type.title,
    letterSpacing: -0.5,
    color: colors.primaryDark,
  },
}));
