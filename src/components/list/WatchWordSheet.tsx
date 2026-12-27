import React, { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useFavoriteStores } from '../../context/FavoriteStoresContext';
import {
  isSearchable,
  MAX_WORD_LENGTH,
  NEW_WORD,
  parsePrice,
  priceText,
  WatchWord,
  WORD_SORT_LABELS,
  WordSettings,
  WordSort,
} from '../../data/watchWords';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, lists, spacing } from '../../theme';
import { ChoiceRow } from '../search/DealFilterSheets';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface WatchWordSheetProps {
  /** The word to change; null adds a new one. */
  word: WatchWord | null;
  onSave: (id: string | null, settings: WordSettings) => Promise<string | null>;
  onRemove: (word: WatchWord) => Promise<void>;
  onClose: () => void;
  onAddFavorites: () => void;
}

interface Problems {
  word?: string;
  min?: string;
  max?: string;
  other?: string;
}

const PRICE_HINT = 'Type a price such as 4.99.';

/** Adds a word to the watch list, or changes one. Mount it to open it. */
export const WatchWordSheet: React.FC<WatchWordSheetProps> = ({ word, onSave, onRemove, onClose, onAddFavorites }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  const { stores } = useFavoriteStores();
  // Side by side, the fields and buttons are cut off once the text is this large.
  const stacked = useWindowDimensions().fontScale > 1.4;
  const start = word ?? NEW_WORD;
  const [text, setText] = useState(start.word);
  const [min, setMin] = useState(priceText(start.minCents));
  const [max, setMax] = useState(priceText(start.maxCents));
  const [sort, setSort] = useState<WordSort>(start.sort);
  const [favoritesOnly, setFavoritesOnly] = useState(start.favoritesOnly);
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const needsFavorites = stores.length === 0 && (favoritesOnly || sort === 'favorites');

  /** The settings as typed, or null after saying what is wrong with them. */
  const read = (): WordSettings | null => {
    const typed = text.replace(/\s+/g, ' ').trim();
    // Free is where every range starts, so zero says nothing.
    const minCents = parsePrice(min) || (parsePrice(min) === undefined ? undefined : null);
    const maxCents = parsePrice(max);
    const found: Problems = {};
    if (typed.length < 2 || !isSearchable(typed)) found.word = 'Type the name of a product, such as milk.';
    if (minCents === undefined) found.min = PRICE_HINT;
    if (maxCents === undefined) found.max = PRICE_HINT;
    else if (maxCents === 0) found.max = 'Must be more than $0.';
    else if (minCents && maxCents !== null && minCents > maxCents) found.max = 'Must not be below the lowest price.';
    setProblems(found);
    if (Object.keys(found).length > 0 || minCents === undefined || maxCents === undefined) return null;
    return { word: typed, minCents, maxCents, sort, favoritesOnly };
  };

  const save = async (then: () => void) => {
    const settings = read();
    if (!settings || busy) return;
    setBusy('save');
    const problem = await onSave(word?.id ?? null, settings);
    setBusy(null);
    if (problem) setProblems({ other: problem });
    else then();
  };

  const remove = async () => {
    if (!word || busy) return;
    setBusy('remove');
    await onRemove(word);
    onClose();
  };

  return (
    <BottomSheet
      visible
      title={word ? 'Edit watched word' : 'Watch a word'}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          {problems.other ? (
            <Text style={[styles.problem, fonts.regular]} accessibilityRole="alert">
              {problems.other}
            </Text>
          ) : null}
          <View style={[styles.buttons, stacked && styles.stacked]}>
            {word ? (
              <Button
                label="Remove"
                variant="secondary"
                style={stacked ? undefined : styles.half}
                loading={busy === 'remove'}
                disabled={busy !== null}
                onPress={() => void remove()}
              />
            ) : null}
            <Button
              label="Save"
              style={stacked ? undefined : styles.half}
              loading={busy === 'save'}
              disabled={busy !== null}
              onPress={() => void save(onClose)}
            />
          </View>
        </View>
      }
    >
      <Input
        label="Word"
        value={text}
        onChangeText={setText}
        placeholder="Milk, coffee, gravel"
        autoFocus={!word}
        maxLength={MAX_WORD_LENGTH}
        autoCapitalize="sentences"
        returnKeyType="done"
        error={problems.word}
        accessibilityLabel="Word to watch"
      />
      <View style={[styles.prices, stacked && styles.stacked]}>
        <Input
          label="Lowest price"
          value={min}
          onChangeText={setMin}
          placeholder="Any"
          keyboardType="decimal-pad"
          maxLength={12}
          error={problems.min}
          containerStyle={stacked ? undefined : styles.half}
          accessibilityLabel="Lowest price in dollars"
        />
        <Input
          label="Highest price"
          value={max}
          onChangeText={setMax}
          placeholder="Any"
          keyboardType="decimal-pad"
          maxLength={12}
          error={problems.max}
          containerStyle={stacked ? undefined : styles.half}
          accessibilityLabel="Highest price in dollars"
        />
      </View>
      <Text style={[styles.hint, fonts.regular]}>Leave both empty to show all prices.</Text>

      <Text style={[styles.section, fonts.bold]} accessibilityRole="header">
        Sort order
      </Text>
      {(Object.keys(WORD_SORT_LABELS) as WordSort[]).map((option) => (
        <ChoiceRow
          key={option}
          kind="radio"
          label={WORD_SORT_LABELS[option]}
          selected={sort === option}
          onPress={() => setSort(option)}
        />
      ))}

      <Text style={[styles.section, fonts.bold]} accessibilityRole="header">
        Stores
      </Text>
      <ChoiceRow
        kind="checkbox"
        label="Favourite stores only"
        detail={stores.length === 0 ? 'You have no favourite stores yet' : `${stores.length} ${stores.length === 1 ? 'store' : 'stores'}`}
        selected={favoritesOnly}
        onPress={() => setFavoritesOnly((value) => !value)}
      />
      {needsFavorites ? (
        <Button
          label="Save and add favourite stores"
          variant="secondary"
          disabled={busy !== null}
          onPress={() =>
            void save(() => {
              onClose();
              onAddFavorites();
            })
          }
        />
      ) : null}
    </BottomSheet>
  );
};

const useStyles = createThemedStyles((colors) => ({
  prices: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stacked: {
    flexDirection: 'column',
  },
  half: {
    flex: 1,
  },
  hint: {
    fontSize: lists.type.small,
    color: colors.textMutedDark,
  },
  section: {
    marginTop: spacing.lg,
    fontSize: lists.type.section,
    color: colors.primaryDark,
  },
  footer: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  problem: {
    fontSize: lists.type.body,
    color: colors.error,
  },
}));
