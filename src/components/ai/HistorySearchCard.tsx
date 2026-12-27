import React, { memo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import type { ListProduct } from '../../data/listData';
import { formatSearchedAt, HistorySearch } from '../../data/searchHistoryData';
import { createThemedStyles, aiHome, fontFamilies, radii, spacing, useTheme } from '../../theme';
import { HistoryProductRow } from './HistoryProductRow';

const { results, touchTarget } = aiHome;
/** Products listed before "Show all" opens the rest. */
const VISIBLE_PRODUCTS = 3;

interface HistorySearchCardProps {
  search: HistorySearch;
  isAdded: (productId: string) => boolean;
  onViewFlyer: (flyerId: string, productId: string) => void;
  onToggleAdd: (product: ListProduct) => void;
  onSearchAgain: (query: string) => void;
  onRemove: (id: string) => void;
}

const HistorySearchCardView: React.FC<HistorySearchCardProps> = ({
  search,
  isAdded,
  onViewFlyer,
  onToggleAdd,
  onSearchAgain,
  onRemove,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [showAll, setShowAll] = useState(false);
  const { id, query, products } = search;
  const shown = showAll ? products : products.slice(0, VISIBLE_PRODUCTS);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.date}>{formatSearchedAt(search.searchedAt)}</Text>
          <Text style={styles.query} numberOfLines={3} accessibilityRole="header">
            {query}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => onRemove(id)}
          activeOpacity={0.7}
          style={styles.remove}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${query} from history`}
        >
          <Icon name="trash-2" size={results.type.heading} color={colors.aiTextMuted} />
        </TouchableOpacity>
      </View>

      {products.length === 0 ? (
        <Text style={styles.empty}>No products were found.</Text>
      ) : (
        shown.map((product) => (
          <HistoryProductRow
            key={product.productId}
            product={product}
            isAdded={isAdded(product.productId)}
            onViewFlyer={onViewFlyer}
            onToggleAdd={onToggleAdd}
          />
        ))
      )}

      <View style={styles.divider} />

      <View style={styles.footer}>
        <TouchableOpacity
          onPress={() => onSearchAgain(query)}
          activeOpacity={0.7}
          style={styles.link}
          accessibilityRole="button"
          accessibilityLabel={`Search again: ${query}`}
        >
          <Icon name="rotate-cw" size={results.type.body} color={colors.aiButton} />
          <Text style={styles.linkText}>Search again</Text>
        </TouchableOpacity>
        {products.length > VISIBLE_PRODUCTS && (
          <TouchableOpacity
            onPress={() => setShowAll((all) => !all)}
            activeOpacity={0.7}
            style={styles.link}
            accessibilityRole="button"
            accessibilityState={{ expanded: showAll }}
          >
            <Text style={styles.linkText}>{showAll ? 'Show less' : `Show all ${products.length}`}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

/** One earlier search with the products it found. */
export const HistorySearchCard = memo(HistorySearchCardView);

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.lg,
    paddingHorizontal: results.cardPadding,
    paddingTop: results.cardPadding,
    paddingBottom: spacing.xs,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  heading: { flex: 1, gap: spacing.xs },
  date: { fontFamily: fontFamilies.interRegular, fontSize: results.type.eyebrow, color: colors.aiTextMuted },
  query: {
    fontFamily: fontFamilies.interBold,
    fontSize: results.type.query,
    lineHeight: results.type.queryLine,
    color: colors.aiInk,
  },
  // The touch area reaches into the card's padding, so the icon lines up with the edge.
  remove: {
    width: touchTarget,
    height: touchTarget,
    marginTop: -spacing.md,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  empty: { fontFamily: fontFamilies.interRegular, fontSize: results.type.body, color: colors.aiTextMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.aiRule },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -spacing.lg,
  },
  link: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  linkText: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.small, color: colors.aiButton },
}));
