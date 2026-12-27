import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedStatusBar } from '../ui/ThemedStatusBar';
import { PageHeader } from '../ui/AppHeader';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { useTabBarClearance } from '../ui/FloatingTabBar';
import { FlyerCard } from '../ui/FlyerCard';
import { FlyerTile } from './FlyerTile';
import { favoriteFromFlyer, useFavoriteStores } from '../../context/FavoriteStoresContext';
import { StoreFlyer } from '../../data/flyerData';
import { createThemedStyles, spacing, useTheme } from '../../theme';

interface FlyerListPageProps {
  title: string;
  /** A line under the title. A grid adds its store count. */
  subtitle?: string;
  /** Two small cards a row and a store count, for a page of many stores. Keep it constant. */
  grid?: boolean;
  /** For a page with the tab bar: the end of the list scrolls clear of it. */
  clearsTabBar?: boolean;
  emptyTitle: string;
  /**
   * Gets the flyers, calling `onRefresh` again if newer ones arrive. Rejects when there is nothing
   * to show. A new function loads again, so keep it stable with useCallback.
   */
  load: (onRefresh: (flyers: StoreFlyer[]) => void) => Promise<StoreFlyer[]>;
  onBack: () => void;
  /** The screen Back leads to. Plain "Back" when that varies. */
  backLabel?: string;
  /** Also gives every flyer of the list, in its order. */
  onFlyerPress: (flyerId: string, listIds: string[]) => void;
}

/** Between the cards of a grid, both ways. */
const GRID_GAP = spacing.lg;

/** A page of flyer cards under a fixed title, with its loading, empty and error states. */
export const FlyerListPage: React.FC<FlyerListPageProps> = ({
  title,
  subtitle,
  grid = false,
  clearsTabBar = false,
  emptyTitle,
  load,
  onBack,
  backLabel,
  onFlyerPress,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();
  const bottomSpace = clearsTabBar ? tabBarClearance : insets.bottom + spacing['2xl'];
  const favoriteStores = useFavoriteStores();
  /** Null until the first answer from the API or the cache. */
  const [flyers, setFlyers] = useState<StoreFlyer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const show = (list: StoreFlyer[]) => {
      if (isMounted) setFlyers(list);
    };
    load(show)
      .then(show)
      .catch(() => isMounted && setFailed(true));
    return () => {
      isMounted = false;
    };
  }, [load, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  const toggleFavorite = (flyer: StoreFlyer) => {
    const store = favoriteFromFlyer(flyer);
    if (store) favoriteStores.toggle(store);
  };

  const open = (flyerId: string) => onFlyerPress(flyerId, (flyers ?? []).map((flyer) => flyer.id));

  const storeCount = new Set(flyers?.map((flyer) => flyer.merchantId ?? flyer.storeName)).size;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ThemedStatusBar />
      {/* Outside the list, so it stays put while the flyers scroll. */}
      <View style={styles.header}>
        <PageHeader
          title={title}
          subtitle={
            grid && storeCount > 0
              ? [subtitle, `${storeCount} ${storeCount === 1 ? 'store' : 'stores'}`].filter(Boolean).join(' · ')
              : (subtitle ?? 'All stores')
          }
          onBack={onBack}
          backLabel={backLabel}
        />
      </View>
      <FlatList
        data={flyers ?? []}
        keyExtractor={(flyer) => flyer.id}
        numColumns={grid ? 2 : 1}
        renderItem={({ item: flyer }) =>
          grid ? (
            <View style={styles.cell}>
              <FlyerTile
                storeName={flyer.storeName}
                storeInitial={flyer.storeLogoInitial}
                storeLogoBg={flyer.storeLogoBg}
                storeLogoColor={flyer.storeLogoColor}
                flyerSubtitle={flyer.flyerDate}
                imageSource={flyer.flyerImage}
                onPress={() => open(flyer.id)}
              />
            </View>
          ) : (
            <FlyerCard
              storeName={flyer.storeName}
              storeInitial={flyer.storeLogoInitial}
              storeLogoBg={flyer.storeLogoBg}
              storeLogoColor={flyer.storeLogoColor}
              badgeText={flyer.badgeText}
              badgeVariant={flyer.badgeVariant === 'dark' ? 'dark' : 'lime'}
              flyerSubtitle={flyer.flyerDate}
              imageSource={flyer.flyerImage}
              isFavorite={favoriteStores.has(flyer.merchantId)}
              onToggleFavorite={() => toggleFavorite(flyer)}
              onPress={() => open(flyer.id)}
            />
          )
        }
        initialNumToRender={grid ? 3 : 4}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, grid && flyers?.length ? styles.gridContent : null, { paddingBottom: bottomSpace }]}
        ListEmptyComponent={
          flyers !== null ? (
            <CalloutCard
              iconName="newspaper"
              title={emptyTitle}
              subtitle="New flyers show up here as they are published."
            />
          ) : failed ? (
            <>
              <CalloutCard
                iconName="wifi-off"
                title="Couldn't load flyers"
                subtitle="Check your connection and try again."
              />
              <Button label="Try again" variant="secondary" onPress={retry} />
            </>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Loading flyers" />
          )
        }
      />
    </SafeAreaView>
  );
};

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing['2xl'],
  },
  content: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.sm,
  },
  // The cells bring half of the space between columns with them.
  gridContent: {
    paddingHorizontal: spacing['2xl'] - GRID_GAP / 2,
  },
  cell: {
    // Half a row even when alone in it.
    width: '50%',
    paddingHorizontal: GRID_GAP / 2,
    paddingBottom: GRID_GAP,
  },
}));
