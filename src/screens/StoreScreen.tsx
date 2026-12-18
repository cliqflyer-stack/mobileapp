import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Button } from '../components/ui/Button';
import { CalloutCard } from '../components/ui/CalloutCard';
import { FlyerCard } from '../components/ui/FlyerCard';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { StoreFlyer } from '../data/flyerData';
import { useInterFonts } from '../hooks/useInterFonts';
import { getStoreFlyers } from '../services/api';
import { StoreRef } from '../services/searchApi';
import { colors, spacing } from '../theme';

interface StoreScreenProps {
  store: StoreRef;
  onBack: () => void;
  onFlyerPress: (flyerId: string) => void;
}

/** A franchise or one of its stores, with its current flyers. */
export const StoreScreen: React.FC<StoreScreenProps> = ({ store, onBack, onFlyerPress }) => {
  const fonts = useInterFonts();
  /** Null until the first answer from the API or the cache. */
  const [flyers, setFlyers] = useState<StoreFlyer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const show = (list: StoreFlyer[]) => {
      if (isMounted) setFlyers(list);
    };
    getStoreFlyers(store.merchantId, store.storeLocationId, show)
      .then(show)
      .catch(() => isMounted && setFailed(true));
    return () => {
      isMounted = false;
    };
  }, [store.merchantId, store.storeLocationId, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return (
    <ScreenWrapper contentContainerStyle={styles.content}>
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
          {store.title}
        </Text>
        <Text style={[styles.subtitle, fonts.regular]}>{store.subtitle}</Text>
      </View>

      {flyers === null && failed ? (
        <>
          <CalloutCard
            iconName="cloud-offline-outline"
            title="Couldn't load flyers"
            subtitle="Check your connection and try again."
          />
          <Button label="Try again" variant="secondary" onPress={retry} />
        </>
      ) : flyers === null ? (
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Loading flyers" />
      ) : flyers.length === 0 ? (
        <CalloutCard
          iconName="newspaper-outline"
          title="No current flyers"
          subtitle="New flyers show up here as they are published."
        />
      ) : (
        flyers.map((flyer) => (
          <FlyerCard
            key={flyer.id}
            storeName={flyer.storeName}
            storeInitial={flyer.storeLogoInitial}
            storeLogoBg={flyer.storeLogoBg}
            storeLogoColor={flyer.storeLogoColor}
            badgeText={flyer.badgeText}
            badgeVariant={flyer.badgeVariant === 'dark' ? 'dark' : 'lime'}
            flyerSubtitle={flyer.flyerDate}
            imageSource={flyer.flyerImage}
            deals={flyer.deals}
            onPress={() => onFlyerPress(flyer.id)}
          />
        ))
      )}

      <View style={styles.dockSpacer} />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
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
  dockSpacer: {
    height: 80,
  },
});
