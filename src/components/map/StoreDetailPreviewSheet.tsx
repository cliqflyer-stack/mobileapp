import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { shortDate } from '../../data/dates';
import { createThemedStyles, iconSizes, mapSizes, radii, spacing, useTheme } from '../../theme';
import { CachedImage } from '../ui/CachedImage';
import type { PlacedStore } from './types';

interface StoreDetailPreviewSheetProps {
  store: PlacedStore;
  onClose: () => void;
  onViewFlyer: (flyerId: string) => void;
  onDirections: (store: PlacedStore) => void;
}

function endsLabel(validTo: string | null): string | null {
  if (!validTo) return null;
  return `Ends ${shortDate(validTo)}`;
}

export const StoreDetailPreviewSheet: React.FC<StoreDetailPreviewSheetProps> = ({
  store,
  onClose,
  onViewFlyer,
  onDirections,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  const { flyer } = store;
  const where = [store.distance ? `${store.distance} away` : null, store.city].filter(Boolean).join(' · ');
  const deals = flyer && flyer.dealCount > 0 ? `${flyer.dealCount} ${flyer.dealCount === 1 ? 'deal' : 'deals'}` : null;
  const flyerMeta = flyer ? [endsLabel(flyer.validTo), deals].filter(Boolean).join(' · ') : '';

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <View style={[styles.logo, { backgroundColor: store.logoBg }]}>
          <Text
            style={[styles.initial, fonts.extraBold, { color: store.logoColor }]}
            numberOfLines={1}
            allowFontScaling={false}
          >
            {store.initial.slice(0, 4)}
          </Text>
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.name, fonts.bold]} numberOfLines={2} accessibilityRole="header">
            {store.name}
          </Text>
          <Text style={[styles.muted, fonts.regular]}>{where}</Text>
        </View>
        <TouchableOpacity
          onPress={onClose}
          activeOpacity={0.7}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Close store details"
        >
          <View style={styles.closeDisc}>
            <Icon name="x" size={iconSizes.small} />
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.addressRow}>
        <Text style={[styles.address, fonts.regular]} numberOfLines={2}>
          {[store.address, store.postalCode].filter(Boolean).join(', ')}
        </Text>
        <TouchableOpacity
          onPress={() => onDirections(store)}
          activeOpacity={0.7}
          style={styles.directions}
          accessibilityRole="button"
          accessibilityLabel={`Directions to ${store.name}`}
        >
          <Icon name="navigation" size={iconSizes.inline} color={colors.primary} />
          <Text style={[styles.directionsText, fonts.semiBold]}>Directions</Text>
        </TouchableOpacity>
      </View>

      {flyer ? (
        <>
          <View style={styles.flyer}>
            <CachedImage source={{ uri: flyer.imageUrl }} style={styles.thumbnail} contentFit="cover" />
            <View style={styles.flyerText}>
              <Text style={[styles.eyebrow, fonts.semiBold]}>CURRENT FLYER</Text>
              <Text style={[styles.flyerTitle, fonts.bold]} numberOfLines={2}>
                {flyer.title}
              </Text>
              {flyerMeta ? (
                <Text style={[styles.muted, fonts.regular]} numberOfLines={2}>
                  {flyerMeta}
                </Text>
              ) : null}
            </View>
          </View>
          <TouchableOpacity
            style={styles.cta}
            onPress={() => onViewFlyer(flyer.id)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`View flyer and deals for ${store.name}`}
          >
            <Text style={[styles.ctaText, fonts.semiBold]}>View flyer & deals</Text>
            <Icon name="arrow-right" color={colors.accentOnFill} />
          </TouchableOpacity>
        </>
      ) : (
        <Text style={[styles.noFlyer, fonts.regular]}>No current flyer for this store. Check back soon.</Text>
      )}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  sheet: {
    // The map shows behind the rounded corners.
    marginTop: -mapSizes.sheetRadius,
    paddingTop: spacing.sm,
    paddingHorizontal: mapSizes.gutter,
    gap: spacing.md,
    borderTopLeftRadius: mapSizes.sheetRadius,
    borderTopRightRadius: mapSizes.sheetRadius,
    backgroundColor: colors.background,
  },
  handle: {
    alignSelf: 'center',
    ...mapSizes.handle,
    borderRadius: radii.full,
    backgroundColor: colors.sheetHandle,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: {
    width: mapSizes.touch,
    height: mapSizes.touch,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: mapSizes.type.body },
  headerText: { flex: 1, gap: spacing.xs },
  name: { fontSize: mapSizes.type.store, letterSpacing: -0.4, color: colors.primaryDark },
  muted: { fontSize: mapSizes.type.small, color: colors.textMutedDark },
  // Lines the disc, not its touch area, up with the page margin.
  close: {
    width: mapSizes.touch,
    height: mapSizes.touch,
    marginRight: (mapSizes.closeDisc - mapSizes.touch) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeDisc: {
    width: mapSizes.closeDisc,
    height: mapSizes.closeDisc,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageContainer,
  },
  // The 44pt touch area of Directions already leaves space above and below.
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: -spacing.md },
  address: { flex: 1, fontSize: mapSizes.type.small, color: colors.textMutedDark },
  directions: { minHeight: mapSizes.touch, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  directionsText: { fontSize: mapSizes.type.small, color: colors.primary },
  flyer: {
    flexDirection: 'row',
    minHeight: mapSizes.flyer.height,
    overflow: 'hidden',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  thumbnail: { width: mapSizes.flyer.imageWidth, alignSelf: 'stretch', backgroundColor: colors.borderSubtle },
  flyerText: { flex: 1, justifyContent: 'center', gap: spacing.xs, padding: spacing.sm },
  eyebrow: { fontSize: mapSizes.type.tiny, color: colors.primary },
  flyerTitle: { fontSize: mapSizes.type.field, color: colors.primaryDark },
  cta: {
    minHeight: mapSizes.actionHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  ctaText: { fontSize: mapSizes.type.field, color: colors.textInverse },
  noFlyer: { fontSize: mapSizes.type.body, color: colors.textSecondary, paddingVertical: spacing.sm },
}));
