import React from 'react';
import { Text, View } from 'react-native';
import { createThemedStyles, radii, shadows, spacing } from '../../theme';
import type { PlacedStore } from './types';

export const PIN_HEIGHT = 40;

/** The badge drawn on the map for one store. */
export const StorePin: React.FC<{ store: PlacedStore; selected: boolean }> = ({ store, selected }) => {
                                                                               const styles = useStyles();
                                                                               return (
  <View style={styles.frame}>
    <View style={[styles.badge, selected && styles.badgeSelected]}>
      <View style={[styles.logo, { backgroundColor: store.logoBg }]}>
        <Text style={[styles.initial, { color: store.logoColor }]} numberOfLines={1} allowFontScaling={false}>
          {store.initial.slice(0, 4)}
        </Text>
      </View>
      <View>
        <Text style={[styles.name, selected && styles.nameSelected]} numberOfLines={1} allowFontScaling={false}>
          {store.merchantName}
        </Text>
        {store.distance ? (
          <Text style={[styles.distance, selected && styles.distanceSelected]} allowFontScaling={false}>
            {store.distance}
          </Text>
        ) : null}
      </View>
    </View>
  </View>
);
                                                                             };

const useStyles = createThemedStyles((colors) => ({
  // Room around the badge so its shadow is not cut off in the marker bitmap.
  frame: { height: PIN_HEIGHT, paddingHorizontal: spacing.xs, justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  badgeSelected: { backgroundColor: colors.primary, borderColor: colors.accentLime },
  logo: { width: 22, height: 22, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 7, fontWeight: '800' },
  name: { maxWidth: 110, fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  nameSelected: { color: colors.textInverse },
  distance: { fontSize: 9, color: colors.textMutedDark },
  distanceSelected: { color: colors.accentOnFill },
}));
