import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { useTabBarClearance } from '../ui/FloatingTabBar';
import { FlyerCard } from '../ui/FlyerCard';
import { favoriteFromFlyer, useFavoriteStores } from '../../context/FavoriteStoresContext';
import { StoreFlyer } from '../../data/flyerData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { colors, spacing } from '../../theme';

interface FlyerListPageProps {
  title: string;
  subtitle: string;
  emptyTitle: string;
  /**
   * Gets the flyers, calling `onRefresh` again if newer ones arrive. Rejects when there is nothing
   * to show. A new function loads again, so keep it stable with useCallback.
   */
  load: (onRefresh: (flyers: StoreFlyer[]) => void) => Promise<StoreFlyer[]>;
  onBack: () => void;
  onFlyerPress: (flyerId: string) => void;
}

/** A page of flyer cards under a title, with its loading, empty and error states. */
export const FlyerListPage: React.FC<FlyerListPageProps> = ({
  title,
  subtitle,
  emptyTitle,
  load,
  onBack,
  onFlyerPress,
}) => {
  const fonts = useInterFonts();
  const bottomSpace = useTabBarClearance();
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

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <FlatList
        data={flyers ?? []}
        keyExtractor={(flyer) => flyer.id}
        renderItem={({ item: flyer }) => (
          <FlyerCard
            storeName={flyer.storeName}
            storeInitial={flyer.storeLogoInitial}
            storeLogoBg={flyer.storeLogoBg}
            storeLogoColor={flyer.storeLogoColor}
            badgeText={flyer.badgeText}
            badgeVariant={flyer.badgeVariant === 'dark' ? 'dark' : 'lime'}
            flyerSubtitle={flyer.flyerDate}
            imageSource={flyer.flyerImage}
            deals={flyer.deals}
            isFavorite={favoriteStores.has(flyer.merchantId)}
            onToggleFavorite={() => toggleFavorite(flyer)}
            onPress={() => onFlyerPress(flyer.id)}
          />
        )}
        initialNumToRender={4}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        ListHeaderComponent={
          <>
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Feather name="arrow-left" size={20} color={colors.primary} />
              <Text style={[styles.backLabel, fonts.semiBold]}>Back</Text>
            </TouchableOpacity>

            <View style={styles.heading}>
              <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
                {title}
              </Text>
              <Text style={[styles.subtitle, fonts.regular]}>{subtitle}</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          flyers !== null ? (
            <CalloutCard
              iconName="newspaper-outline"
              title={emptyTitle}
              subtitle="New flyers show up here as they are published."
            />
          ) : failed ? (
            <>
              <CalloutCard
                iconName="cloud-offline-outline"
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing['2xl'],
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: 44,
  },
  backLabel: {
    fontSize: 14,
    color: colors.primary,
  },
  heading: {
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 22,
    color: colors.primaryDark,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMutedDark,
  },
});
