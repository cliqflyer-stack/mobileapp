import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackLink } from '../ui/AppHeader';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { Icon } from '../ui/Icon';
import { ScreenWrapper } from '../ui/ScreenWrapper';
import { ResultRow } from '../home/ResultRow';
import { FlyerListing, matchListings } from '../../data/flyerSearch';
import { useFocusOnArrival } from '../../hooks/useFocusOnArrival';
import { useInterFonts } from '../../hooks/useInterFonts';
import { MAX_SEARCH_LENGTH } from '../../services/searchApi';
import { createThemedStyles, iconSizes, search as sizes, spacing, useTheme } from '../../theme';

interface FlyerSearchPanelProps {
  storeName: string;
  /** Null while the flyer's products are on their way. */
  listings: FlyerListing[] | null;
  /** The products could not be loaded. */
  failed: boolean;
  onRetry: () => void;
  query: string;
  onQueryChange: (query: string) => void;
  /** A product was chosen, to be shown on the flyer. */
  onPick: (listing: FlyerListing) => void;
  onClose: () => void;
  /** Searches every store instead. */
  onSearchAll: (query: string) => void;
}

/** Search within the open flyer: all of its products, narrowed as the shopper types. */
export const FlyerSearchPanel: React.FC<FlyerSearchPanelProps> = ({
  storeName,
  listings,
  failed,
  onRetry,
  query,
  onQueryChange,
  onPick,
  onClose,
  onSearchAll,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  const fieldRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useFocusOnArrival(fieldRef);

  // Android's Back button closes the search, not the flyer.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  const found = listings ? matchListings(listings, query) : [];
  const total = listings?.length ?? 0;
  const counted = `${total} ${total === 1 ? 'product' : 'products'}`;

  return (
    <View style={styles.panel} accessibilityViewIsModal>
      <ScreenWrapper scrollable={false} fullBleedBottom contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <BackLink onPress={onClose} label="Flyer" />
        </View>

        <View style={styles.field}>
          <Icon name="search" />
          <TextInput
            ref={fieldRef}
            style={[styles.input, fonts.regular]}
            placeholder={`Search this ${storeName} flyer`}
            placeholderTextColor={colors.textMutedDark}
            value={query}
            onChangeText={onQueryChange}
            maxLength={MAX_SEARCH_LENGTH}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={`Search products in the ${storeName} flyer`}
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                onQueryChange('');
                fieldRef.current?.focus();
              }}
              hitSlop={CLEAR_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="x" size={iconSizes.control} color={colors.textMutedDark} />
            </TouchableOpacity>
          )}
        </View>

        {total > 0 ? (
          <Text style={[styles.count, fonts.regular]} accessibilityLiveRegion="polite">
            {query.trim() ? `${found.length} of ${counted}` : `${counted} in this flyer`}
          </Text>
        ) : null}

        <FlatList
          data={found}
          keyExtractor={({ hotspotId }) => hotspotId}
          style={styles.list}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + spacing['2xl'] }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const { product } = item;
            const price = product.offerPrice ?? product.regularPrice;
            const priceText = price === null ? 'See flyer' : `$${price.toFixed(2)}`;
            return (
              <ResultRow
                imageUrl={(product.image as { uri?: string }).uri}
                title={product.name}
                detail={[product.brand, product.unit].filter(Boolean).join(' · ')}
                price={priceText}
                onPress={() => onPick(item)}
                accessibilityLabel={`${product.name}, ${priceText}. Show in flyer`}
              />
            );
          }}
          ListFooterComponent={
            found.length > 0 ? (
              <Text style={[styles.count, fonts.regular]}>Prices in CAD and can change. Check in store.</Text>
            ) : undefined
          }
          ListEmptyComponent={
            failed ? (
              <View style={styles.empty}>
                <CalloutCard
                  iconName="wifi-off"
                  title="Couldn't load products"
                  subtitle="Check your connection and try again."
                />
                <Button label="Try again" variant="secondary" onPress={onRetry} />
              </View>
            ) : listings === null ? (
              <ActivityIndicator color={colors.primary} accessibilityLabel="Loading products" />
            ) : total === 0 ? (
              <CalloutCard
                iconName="newspaper"
                title="No products listed"
                subtitle="Browse the flyer to see what's on it."
              />
            ) : (
              <View style={styles.empty}>
                <CalloutCard
                  iconName="search"
                  title="Not in this flyer"
                  subtitle="Try another name, or search every store."
                />
                <Button label="Search all stores" variant="secondary" onPress={() => onSearchAll(query.trim())} />
              </View>
            )
          }
        />
      </ScreenWrapper>
    </View>
  );
};

const CLEAR_SLOP = { top: 14, bottom: 14, left: 14, right: 14 };

const useStyles = createThemedStyles((colors) => ({
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 0,
  },
  topRow: {
    flexDirection: 'row',
    paddingVertical: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: sizes.field.height,
    paddingHorizontal: spacing.lg,
    borderRadius: sizes.field.radius,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: colors.primaryDark,
  },
  count: {
    marginTop: spacing.md,
    fontSize: 11,
    color: colors.textMutedDark,
  },
  list: {
    flex: 1,
    // Room for the rows' shadows, which the list would clip.
    marginHorizontal: -spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  empty: {
    gap: spacing.md,
  },
}));
