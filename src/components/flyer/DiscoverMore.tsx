import React, { useContext } from 'react';
import { Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { FlyerCarousel } from '../home/FlyerCarousel';
import { FooterTapContext } from './InteractiveFlyerCanvas';
import type { StoreFlyer } from '../../data/flyerData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, spacing } from '../../theme';

interface DiscoverMoreProps {
  flyers: StoreFlyer[];
  favorites: ReadonlySet<string>;
  onToggleFavorite: (flyerId: string) => void;
  onFlyerPress: (flyerId: string) => void;
}

/** Page side margin, as on the home page, whose weekly flyers this matches. */
const GUTTER = spacing['2xl'];

/** Flyers like the one above, under its end. */
export const DiscoverMore: React.FC<DiscoverMoreProps> = ({ flyers, favorites, onToggleFavorite, onFlyerPress }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  const tap = useContext(FooterTapContext);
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
        favorites={favorites}
        onToggleFavorite={(id) => tap(() => onToggleFavorite(id))}
        onFlyerPress={(id) => tap(() => onFlyerPress(id))}
      />
    </View>
  );
};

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
