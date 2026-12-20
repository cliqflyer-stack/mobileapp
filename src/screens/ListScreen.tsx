import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { SvgXml } from 'react-native-svg';
import { bell } from '../components/home/homeIcons';
import { AddItemBar } from '../components/list/AddItemBar';
import { ListTab, ListTabs } from '../components/list/ListTabs';
import { ShoppingList } from '../components/list/ShoppingList';
import { WatchList } from '../components/list/WatchList';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { useShoppingList } from '../context/ShoppingListContext';
import { useWatchlist } from '../context/WatchlistContext';
import type { ListTarget } from '../data/listData';
import { useInterFonts } from '../hooks/useInterFonts';
import { colors, lists, spacing } from '../theme';

interface ListScreenProps {
  /** Held by the app, so that coming back from a flyer shows the same list. */
  tab: ListTab;
  onTabChange: (tab: ListTab) => void;
  onSignIn: () => void;
  onOpenProduct: (flyerId: string, productId: string) => void;
  /** The store's current flyers. */
  onOpenStore: (merchantId: string, name: string) => void;
  /** Explore, with the search field ready to type in. */
  onSearch: () => void;
  onBrowse: () => void;
}

/** The List tab: the shopping list (Figma 8:28998) and the watch list (Figma 8:29085). */
export const ListScreen: React.FC<ListScreenProps> = ({
  tab,
  onTabChange,
  onSignIn,
  onOpenProduct,
  onOpenStore,
  onSearch,
  onBrowse,
}) => {
  const fonts = useInterFonts();
  const bottomSpace = useTabBarClearance() + spacing['2xl'];
  const { refresh: refreshList } = useShoppingList();
  const { refresh: refreshWatches, signedIn, items: watches } = useWatchlist();
  const [editing, setEditing] = useState(false);
  /** Where a typed item goes; null while the field is closed. */
  const [addTo, setAddTo] = useState<ListTarget | null>(null);
  const closeAdd = useCallback(() => setAddTo(null), []);
  const adding = tab === 'shopping' ? addTo : null;
  useTabBarOptions({ hidden: adding !== null });

  // Offers begin and end while the app is open, so each visit asks again.
  useEffect(() => {
    void (tab === 'shopping' ? refreshList() : refreshWatches());
  }, [tab, refreshList, refreshWatches]);

  const changeTab = (next: ListTab) => {
    setEditing(false);
    closeAdd();
    onTabChange(next);
  };

  const tabs = <ListTabs active={tab} onChange={changeTab} />;
  const canEdit = watches.length > 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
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
              <View style={styles.headerRow}>
                <BrandLogo height={32} />
                <View style={styles.actions}>
                  <TouchableOpacity
                    onPress={onSearch}
                    activeOpacity={0.7}
                    style={styles.iconButton}
                    accessibilityRole="button"
                    accessibilityLabel="Find a product to add"
                  >
                    <Feather name="plus" size={22} color={colors.primaryDark} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => changeTab('watch')}
                    activeOpacity={0.7}
                    style={[styles.iconButton, styles.lastIcon]}
                    accessibilityRole="button"
                    accessibilityLabel="Price drops"
                  >
                    <SvgXml xml={bell} />
                  </TouchableOpacity>
                </View>
              </View>
              {tabs}
            </>
          }
        />
      ) : (
        <WatchList
          bottomSpace={bottomSpace}
          editing={editing && canEdit}
          onSignIn={onSignIn}
          onOpenProduct={onOpenProduct}
          onFindProduct={onSearch}
          header={
            <View style={styles.watchHeader}>
              <View style={styles.headerRow}>
                <TouchableOpacity
                  onPress={() => changeTab('shopping')}
                  activeOpacity={0.7}
                  style={[styles.iconButton, styles.firstIcon]}
                  accessibilityRole="button"
                  accessibilityLabel="Back to the shopping list"
                >
                  <Feather name="arrow-left" size={20} color={colors.primaryDark} />
                </TouchableOpacity>
                <Text style={[styles.eyebrow, fonts.semiBold]}>WATCH LIST</Text>
                {canEdit ? (
                  <TouchableOpacity
                    onPress={() => setEditing((value) => !value)}
                    activeOpacity={0.7}
                    style={[styles.iconButton, styles.lastIcon]}
                    accessibilityRole="button"
                    accessibilityLabel={editing ? 'Finish editing' : 'Edit the watch list'}
                  >
                    {editing ? (
                      <Text style={[styles.done, fonts.semiBold]}>Done</Text>
                    ) : (
                      <Feather name="more-horizontal" size={20} color={colors.primaryDark} />
                    )}
                  </TouchableOpacity>
                ) : (
                  <View style={styles.iconButton} />
                )}
              </View>
              <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
                Wait for the good price.
              </Text>
              {tabs}
            </View>
          }
        />
      )}
      {adding ? <AddItemBar target={adding} onTargetChange={setAddTo} onClose={closeAdd} /> : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconButton: {
    minWidth: lists.touch,
    height: lists.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Lines the icon up with the cards instead of its touch area.
  firstIcon: {
    marginLeft: -spacing.md,
  },
  lastIcon: {
    marginRight: -spacing.md,
  },
  watchHeader: {
    marginBottom: spacing.xl,
  },
  eyebrow: {
    fontSize: lists.type.tiny,
    color: colors.textMutedDark,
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
});
