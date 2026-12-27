import React, { useState } from 'react';
import { LayoutChangeEvent, ScrollView, ScrollViewProps, Text, View } from 'react-native';
import { FlyerCard } from '../ui/FlyerCard';
import { StoreFlyer } from '../../data/flyerData';
import { createThemedStyles, radii, shadows } from '../../theme';
import { useInterFonts } from '../../hooks/useInterFonts';

/** Figma 447:6: cards as wide as the page column, 264 tall, 12 apart. */
const GAP = 12;
const IMAGE_HEIGHT = 200;
const CARD_HEIGHT = 264;

interface FlyerCarouselProps {
  flyers: StoreFlyer[];
  /** Page side margin. The scroller itself runs to the screen edges. */
  gutter: number;
  favorites: ReadonlySet<string>;
  onToggleFavorite: (flyerId: string) => void;
  onFlyerPress: (flyerId: string) => void;
  /** The sideways scroller, for a place where the plain one gets in the way of a gesture. */
  ScrollComponent?: React.ComponentType<ScrollViewProps>;
}

export const FlyerCarousel: React.FC<FlyerCarouselProps> = ({
  flyers,
  gutter,
  favorites,
  onToggleFavorite,
  onFlyerPress,
  ScrollComponent = ScrollView,
}) => {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const fonts = useInterFonts();
  const cardWidth = Math.max(0, width - gutter * 2);

  const handleLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={{ marginHorizontal: -gutter }} onLayout={handleLayout}>
      {flyers.length === 0 || cardWidth === 0 ? (
        // Flyers still loading: hold the space so the page does not jump.
        <View style={[styles.placeholder, { marginHorizontal: gutter }]} />
      ) : (
        <ScrollComponent
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.track}
          contentContainerStyle={[styles.trackContent, { paddingHorizontal: gutter }]}
        >
          {flyers.map((flyer) => (
            <View key={flyer.id} style={{ width: cardWidth }}>
              <FlyerCard
                storeName={flyer.storeName}
                storeInitial={flyer.storeLogoInitial}
                storeLogoBg={flyer.storeLogoBg}
                storeLogoColor={flyer.storeLogoColor}
                badgeText={flyer.badgeText}
                badgeVariant={flyer.badgeVariant === 'dark' ? 'dark' : 'lime'}
                flyerSubtitle={flyer.flyerDate}
                imageSource={flyer.flyerImage}
                imageHeight={IMAGE_HEIGHT}
                isFavorite={favorites.has(flyer.id)}
                onToggleFavorite={() => onToggleFavorite(flyer.id)}
                onPress={() => onFlyerPress(flyer.id)}
                style={styles.card}
              />
            </View>
          ))}
        </ScrollComponent>
      )}

      {flyers.length > 1 && (
        <View style={[styles.guide, { marginHorizontal: gutter }]}>
          <Text style={[styles.hint, fonts.semiBold]}>Swipe for the next store →</Text>
          <Text style={[styles.count, fonts.regular]}>{flyers.length} stores</Text>
        </View>
      )}
    </View>
  );
};

/** Room around the cards inside the scroller, which would otherwise clip their shadows. */
const SHADOW_TOP = 8;
const SHADOW_BOTTOM = 20;

const useStyles = createThemedStyles((colors) => ({
  track: {
    marginTop: -SHADOW_TOP,
    marginBottom: GAP - SHADOW_BOTTOM,
  },
  trackContent: {
    gap: GAP,
    paddingTop: SHADOW_TOP,
    paddingBottom: SHADOW_BOTTOM,
  },
  card: {
    height: CARD_HEIGHT,
    marginBottom: 0,
  },
  placeholder: {
    height: CARD_HEIGHT,
    marginBottom: GAP,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  guide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hint: {
    fontSize: 11,
    color: colors.primary,
  },
  count: {
    fontSize: 11,
    color: colors.carouselHint,
  },
}));
