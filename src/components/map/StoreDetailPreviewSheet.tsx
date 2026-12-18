import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { shortDate } from '../../data/dates';
import { colors, radii, spacing } from '../../theme';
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
  const insets = useSafeAreaInsets();
  const { flyer } = store;
  const where = [store.distance ? `${store.distance} away` : null, store.city].filter(Boolean).join(' · ');
  const flyerMeta = flyer ? [flyer.subtitle, endsLabel(flyer.validTo)].filter(Boolean).join(' · ') : '';

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <View style={styles.header}>
        <View style={[styles.logo, { backgroundColor: store.logoBg }]}>
          <Text style={[styles.initial, { color: store.logoColor }]} numberOfLines={1} allowFontScaling={false}>
            {store.initial.slice(0, 4)}
          </Text>
        </View>
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={2}>
            {store.name}
          </Text>
          <Text style={styles.muted}>{where}</Text>
        </View>
        <TouchableOpacity
          onPress={onClose}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Close store details"
        >
          <Feather name="x" size={18} color={colors.textDark} />
        </TouchableOpacity>
      </View>

      <View style={styles.addressRow}>
        <Feather name="map-pin" size={14} color={colors.textMutedDark} />
        <Text style={styles.address} numberOfLines={2}>
          {[store.address, store.postalCode].filter(Boolean).join(', ')}
        </Text>
        <TouchableOpacity
          onPress={() => onDirections(store)}
          style={styles.directions}
          accessibilityRole="button"
          accessibilityLabel={`Directions to ${store.name}`}
        >
          <Ionicons name="navigate-outline" size={14} color={colors.primary} />
          <Text style={styles.directionsText}>Directions</Text>
        </TouchableOpacity>
      </View>

      {flyer ? (
        <>
          <View style={styles.flyer}>
            <CachedImage source={{ uri: flyer.imageUrl }} style={styles.thumbnail} contentFit="cover" />
            <View style={styles.flyerText}>
              <Text style={styles.flyerTitle} numberOfLines={2}>
                {flyer.title}
              </Text>
              {flyerMeta ? <Text style={styles.muted}>{flyerMeta}</Text> : null}
              {flyer.dealCount > 0 ? (
                <Text style={styles.deals}>
                  {flyer.dealCount} {flyer.dealCount === 1 ? 'deal' : 'deals'} inside
                </Text>
              ) : null}
            </View>
          </View>
          <TouchableOpacity
            style={styles.cta}
            onPress={() => onViewFlyer(flyer.id)}
            accessibilityRole="button"
            accessibilityLabel={`View flyer and deals for ${store.name}`}
          >
            <Text style={styles.ctaText}>View flyer & deals →</Text>
          </TouchableOpacity>
        </>
      ) : (
        <Text style={styles.noFlyer}>No current flyer for this store. Check back soon.</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.surfaceWhite,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: { width: 44, height: 44, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 12, fontWeight: '800' },
  headerText: { flex: 1 },
  name: { fontSize: 17, fontWeight: '800', color: colors.primaryDark },
  muted: { fontSize: 12, color: colors.textMutedDark },
  close: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.borderSubtle,
  },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  address: { flex: 1, fontSize: 12, color: colors.textMutedDark },
  directions: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primaryTint,
  },
  directionsText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  flyer: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  thumbnail: { width: 56, height: 72, borderRadius: radii.sm, backgroundColor: colors.borderSubtle },
  flyerText: { flex: 1, justifyContent: 'center', gap: spacing.xs },
  flyerTitle: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  deals: { fontSize: 12, fontWeight: '700', color: colors.primary },
  cta: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
  ctaText: { fontSize: 15, fontWeight: '700', color: colors.textInverse },
  noFlyer: { fontSize: 13, color: colors.textSecondary, paddingVertical: spacing.sm },
});
