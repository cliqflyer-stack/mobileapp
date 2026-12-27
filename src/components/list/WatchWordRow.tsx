import React, { memo } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { DealOffer, offerKey } from '../../data/dealData';
import { untilLabel } from '../../data/dates';
import { formatPrice, unitLabel } from '../../data/listData';
import { rangeLabel, settingsLabel, WatchWord, WordDeals } from '../../data/watchWords';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, iconSizes, lists, radii, spacing, useTheme } from '../../theme';
import { CachedImage } from '../ui/CachedImage';
import { Icon } from '../ui/Icon';

interface WatchWordRowProps {
  word: WatchWord;
  /** Undefined while they are on their way. */
  deals: WordDeals | undefined;
  /** The deals could not be loaded. */
  failed: boolean;
  /** Shows a remove button in place of Edit. */
  editing: boolean;
  busy: boolean;
  /** It only looks at favourite stores, and there are none. */
  needsFavorites: boolean;
  onEdit: (word: WatchWord) => void;
  onRemove: (word: WatchWord) => void;
  onOpenDeal: (offer: DealOffer) => void;
  onSeeAll: (word: WatchWord) => void;
  onAddFavorites: () => void;
}

/** From this many deals on, seeing them side by side on their own page helps. */
const SEE_ALL_FROM = 4;

const DealCard: React.FC<{ offer: DealOffer; onOpen: (offer: DealOffer) => void }> = ({ offer, onOpen }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  // Grows with the text, so that large text does not break words in half.
  const scale = Math.min(Math.max(useWindowDimensions().fontScale, 1), lists.wordCard.maxScale);
  const price = offer.priceCents === null ? 'See flyer' : formatPrice(offer.priceCents);
  const until = offer.validTo ? untilLabel(offer.validTo) : null;
  return (
    <TouchableOpacity
      onPress={() => onOpen(offer)}
      activeOpacity={0.8}
      style={[styles.card, { width: lists.wordCard.width * scale }]}
      accessibilityRole="button"
      accessibilityLabel={[offer.name, unitLabel(offer.unit), price, `at ${offer.merchantName}`, until].filter(Boolean).join(', ')}
    >
      <CachedImage source={{ uri: offer.imageUrl }} style={styles.image} contentFit="contain" />
      <Text
        style={[offer.priceCents === null ? styles.noPrice : styles.price, fonts.bold]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {price}
      </Text>
      <Text style={[styles.name, fonts.semiBold]} numberOfLines={2}>
        {offer.name}
      </Text>
      <Text style={[styles.small, fonts.regular]} numberOfLines={1}>
        {offer.merchantName}
      </Text>
      {until ? (
        <Text style={[styles.small, fonts.regular]} numberOfLines={1}>
          {until}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
};

const WatchWordRowView: React.FC<WatchWordRowProps> = ({
  word,
  deals,
  failed,
  editing,
  busy,
  needsFavorites,
  onEdit,
  onRemove,
  onOpenDeal,
  onSeeAll,
  onAddFavorites,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const total = deals?.total ?? 0;

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={[styles.word, fonts.bold]} accessibilityRole="header" numberOfLines={2}>
            {word.word}
          </Text>
          <Text style={[styles.small, fonts.regular]}>{settingsLabel(word)}</Text>
        </View>
        {busy ? (
          <View style={styles.action}>
            <ActivityIndicator size="small" color={colors.primary} accessibilityLabel="Removing" />
          </View>
        ) : editing ? (
          <TouchableOpacity
            onPress={() => onRemove(word)}
            activeOpacity={0.7}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={`Stop watching ${word.word}`}
          >
            <Icon name="trash-2" size={iconSizes.control} color={colors.error} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => onEdit(word)}
            activeOpacity={0.7}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${word.word}, price range, order and stores`}
          >
            <Text style={[styles.actionText, fonts.semiBold]}>Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      {needsFavorites ? (
        <TouchableOpacity onPress={onAddFavorites} activeOpacity={0.7} style={styles.empty} accessibilityRole="button">
          <Text style={[styles.emptyText, fonts.semiBold, styles.link]}>Add favourite stores to see deals here.</Text>
        </TouchableOpacity>
      ) : total > 0 ? (
        <FlatList
          horizontal
          data={deals?.offers}
          keyExtractor={offerKey}
          renderItem={({ item }) => <DealCard offer={item} onOpen={onOpenDeal} />}
          initialNumToRender={4}
          showsHorizontalScrollIndicator={false}
          style={styles.row}
          contentContainerStyle={styles.rowContent}
          ListFooterComponent={
            total >= SEE_ALL_FROM ? (
              <TouchableOpacity
                onPress={() => onSeeAll(word)}
                activeOpacity={0.7}
                style={styles.seeAll}
                accessibilityRole="button"
                accessibilityLabel={`See all ${total} deals for ${word.word}`}
              >
                <Text style={[styles.actionText, fonts.semiBold]}>See all {total}</Text>
                <Icon name="chevron-right" size={iconSizes.control} color={colors.primary} />
              </TouchableOpacity>
            ) : undefined
          }
          ListFooterComponentStyle={styles.seeAllBox}
        />
      ) : (
        <View style={styles.empty}>
          {deals ? (
            <Text style={[styles.emptyText, fonts.regular]}>
              {rangeLabel(word) ? 'Nothing in this price range right now.' : 'No deals right now.'} {"We'll keep looking."}
            </Text>
          ) : failed ? (
            <Text style={[styles.emptyText, fonts.regular]}>{"Couldn't load the deals."}</Text>
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.spinner} accessibilityLabel={`Looking for ${word.word}`} />
          )}
        </View>
      )}
    </View>
  );
};

/** A watched word with today's deals for it in a row that scrolls sideways. */
export const WatchWordRow = memo(WatchWordRowView);

const useStyles = createThemedStyles((colors) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: lists.touch,
  },
  heading: {
    flex: 1,
    gap: 2,
  },
  word: {
    fontSize: lists.type.section,
    color: colors.primaryDark,
  },
  action: {
    minWidth: lists.touch,
    minHeight: lists.touch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: lists.type.body,
    color: colors.primary,
  },
  // Out to the edges of the screen, so that a cut-off card shows there is more.
  row: {
    marginTop: spacing.sm,
    marginHorizontal: -lists.gutter,
  },
  rowContent: {
    gap: spacing.md,
    paddingHorizontal: lists.gutter,
  },
  card: {
    padding: spacing.md,
    gap: 2,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  image: {
    width: '100%',
    height: lists.wordCard.imageHeight,
    marginBottom: spacing.xs,
  },
  price: {
    fontSize: lists.type.price,
    color: colors.primaryDark,
  },
  noPrice: {
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  name: {
    fontSize: lists.type.body,
    color: colors.primaryDark,
  },
  small: {
    fontSize: lists.type.small,
    color: colors.textMutedDark,
  },
  seeAllBox: {
    justifyContent: 'center',
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: lists.touch,
    paddingHorizontal: spacing.sm,
  },
  empty: {
    minHeight: lists.touch,
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: lists.type.body,
    color: colors.textMutedDark,
  },
  link: {
    color: colors.primary,
  },
  spinner: {
    alignSelf: 'flex-start',
  },
}));
