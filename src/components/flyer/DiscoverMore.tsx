import React, { memo, useContext } from 'react';
import { Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { FlyerCarousel } from '../home/FlyerCarousel';
import { FooterTapContext } from './InteractiveFlyerCanvas';
import { favoriteFromFlyer, useFavoriteStores } from '../../context/FavoriteStoresContext';
import type { StoreFlyer } from '../../data/flyerData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, spacing } from '../../theme';

interface DiscoverMoreProps {
  flyers: StoreFlyer[];
  /** The flyer they are under. */
  flyerId: string;
  /** Opens one of them, to swipe among `listIds`. */
  onOpenFlyer: (flyerId: string, listIds: string[]) => void;
}

/** Page side margin, as on the home page, whose weekly flyers this matches. */
const GUTTER = spacing['2xl'];

/** Flyers like the one above, under its end. Not drawn again when only the page above changes. */
export const DiscoverMore = memo(function DiscoverMore({ flyers, flyerId, onOpenFlyer }: DiscoverMoreProps) {
  const styles = useStyles();
  const fonts = useInterFonts();
  const tap = useContext(FooterTapContext);
  const favoriteStores = useFavoriteStores();

  const toggleFavorite = (id: string) => {
    const flyer = flyers.find((f) => f.id === id);
    const store = flyer && favoriteFromFlyer(flyer);
    if (store) favoriteStores.toggle(store);
  };
  // Swiping from the one opened leads back to this flyer too.
  const open = (id: string) => onOpenFlyer(id, [flyerId, ...flyers.map((f) => f.id)]);

  return (
    <View style={styles.section}>
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
        Discover more
      </Text>
      <FlyerCarousel
        gutter={GUTTER}
        // Takes turns with the page's drag: the plain one keeps an up-and-down touch to itself.
        ScrollComponent={ScrollView}
        flyers={flyers}
        favorites={new Set(flyers.filter((f) => favoriteStores.has(f.merchantId)).map((f) => f.id))}
        onToggleFavorite={(id) => tap(() => toggleFavorite(id))}
        onFlyerPress={(id) => tap(() => open(id))}
      />
    </View>
  );
});

const useStyles = createThemedStyles((colors) => ({
  section: {
    paddingHorizontal: GUTTER,
    paddingTop: spacing['2xl'],
  },
  title: {
    marginBottom: 18,
    fontSize: 18,
    color: colors.primaryDark,
  },
}));
