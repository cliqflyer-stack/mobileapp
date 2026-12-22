import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { StoreFlyer } from '../../data/flyerData';
import { searchFlyers } from '../../data/flyerSearch';
import { useInterFonts } from '../../hooks/useInterFonts';
import { CatalogResults, StoreRef } from '../../services/searchApi';
import { createThemedStyles, spacing, useTheme } from '../../theme';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { ResultRow } from './ResultRow';

/** Which groups of suggestions to show. */
export type SearchScope = 'all' | 'flyers' | 'stores';

interface SearchResultsProps {
  scope: SearchScope;
  query: string;
  /** The API's answer, or null while the first one is on its way or after a failure. */
  results: CatalogResults | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  /** The flyers already on the home screen, searched instead when the API cannot be reached. */
  flyers: StoreFlyer[];
  /** Opens a flyer, zoomed in on a product when one is given. */
  onOpenFlyer: (flyerId: string, productId?: string) => void;
  onOpenStore: (store: StoreRef) => void;
  /** Opens the details of a product on a flyer. */
  onOpenDeal: (productId: string, flyerId: string) => void;
}

function fromLoadedFlyers(flyers: StoreFlyer[], query: string): CatalogResults {
  const { stores, products } = searchFlyers(flyers, query);
  return {
    franchises: [],
    stores: [],
    flyers: stores.map((flyer) => ({
      id: flyer.id,
      title: flyer.storeName,
      subtitle: flyer.flyerDate,
      merchantName: flyer.storeName,
      imageUrl: (flyer.flyerImage as { uri?: string }).uri ?? '',
    })),
    products: products.map(({ flyer, product }) => ({
      id: product.id,
      flyerId: flyer.id,
      name: product.name,
      brand: product.brand,
      unit: product.unit ?? null,
      price: product.price,
      imageUrl: product.imageUrl,
      merchantName: flyer.storeName,
    })),
  };
}

const priceText = (price: number | null) => (price === null ? 'See flyer' : `$${price.toFixed(2)}`);

export const SearchResults: React.FC<SearchResultsProps> = ({
  scope,
  query,
  results,
  loading,
  failed,
  onRetry,
  flyers,
  onOpenFlyer,
  onOpenStore,
  onOpenDeal,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const found = failed ? fromLoadedFlyers(flyers, query) : results;
  const shown = found && {
    franchises: scope === 'flyers' ? [] : found.franchises,
    stores: scope === 'flyers' ? [] : found.stores,
    flyers: scope === 'stores' ? [] : found.flyers,
    products: scope === 'all' ? found.products : [],
  };
  const count = shown
    ? shown.franchises.length + shown.stores.length + shown.flyers.length + shown.products.length
    : 0;

  const section = (title: string, rows: React.ReactNode[]) =>
    rows.length > 0 && (
      <View style={styles.section}>
        <Text style={[styles.heading, fonts.bold]} accessibilityRole="header">
          {title}
        </Text>
        {rows}
      </View>
    );

  return (
    <View style={styles.list}>
      {failed && (
        <>
          <CalloutCard
            iconName="wifi-off"
            title="Search is unavailable"
            subtitle={
              count > 0
                ? "Showing matches from this week's flyers only."
                : 'Check your connection and try again.'
            }
          />
          <Button label="Try again" variant="secondary" onPress={onRetry} />
        </>
      )}
      {loading && (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Searching" />
      )}
      {!loading && !failed && shown && count === 0 && (
        <CalloutCard
          iconName="search"
          title="No matches"
          subtitle="Try another name, or ask SwippeAI."
        />
      )}

      {shown && (
        <>
          {section(
            'Franchises',
            shown.franchises.map((franchise) => (
              <ResultRow
                key={franchise.id}
                brand={franchise}
                title={franchise.name}
                detail="Franchise"
                onPress={() =>
                  onOpenStore({
                    merchantId: franchise.id,
                    title: franchise.name,
                    subtitle: 'Current flyers',
                    initial: franchise.initial,
                    logoBg: franchise.logoBg,
                    logoColor: franchise.logoColor,
                  })
                }
                accessibilityLabel={`${franchise.name} franchise. Show its flyers`}
              />
            )),
          )}
          {section(
            'Stores',
            shown.stores.map((store) => {
              const address = `${store.address}, ${store.city}, ${store.province}`;
              return (
                <ResultRow
                  key={store.id}
                  brand={store}
                  title={store.name}
                  detail={`${store.merchantName} · ${address}`}
                  onPress={() =>
                    onOpenStore({
                      merchantId: store.merchantId,
                      storeLocationId: store.id,
                      title: store.name,
                      subtitle: address,
                      initial: store.initial,
                      logoBg: store.logoBg,
                      logoColor: store.logoColor,
                    })
                  }
                  accessibilityLabel={`${store.name}, ${address}. Show its flyers`}
                />
              );
            }),
          )}
          {section(
            'Flyers',
            shown.flyers.map((flyer) => (
              <ResultRow
                key={flyer.id}
                imageUrl={flyer.imageUrl}
                title={flyer.title}
                detail={[flyer.merchantName, flyer.subtitle].filter(Boolean).join(' · ')}
                onPress={() => onOpenFlyer(flyer.id)}
                accessibilityLabel={`${flyer.title}, ${flyer.merchantName}. Open flyer`}
              />
            )),
          )}
          {section(
            'Products',
            shown.products.map((product) => (
              <ResultRow
                key={`${product.flyerId}:${product.id}`}
                imageUrl={product.imageUrl}
                title={product.name}
                detail={[product.unit, product.merchantName].filter(Boolean).join(' · ')}
                price={priceText(product.price)}
                // Without the API there are no details to show, but the flyer may be on the phone.
                onPress={() =>
                  failed ? onOpenFlyer(product.flyerId, product.id) : onOpenDeal(product.id, product.flyerId)
                }
                accessibilityLabel={`${product.name}, ${priceText(product.price)}, at ${product.merchantName}. ${failed ? 'Show in flyer' : 'Show deal'}`}
              />
            )),
          )}
          {shown.products.length > 0 && (
            <Text style={[styles.note, fonts.regular]}>
              Prices in CAD and can change. Check in store before you buy.
            </Text>
          )}
        </>
      )}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  list: {
    marginTop: spacing.lg,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  heading: {
    fontSize: 14,
    color: colors.primaryDark,
  },
  note: {
    fontSize: 10,
    color: colors.textMutedDark,
    marginBottom: spacing.lg,
  },
}));
