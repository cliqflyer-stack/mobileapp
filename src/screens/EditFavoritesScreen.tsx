import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TitleHeader } from '../components/ui/AppHeader';
import { Button } from '../components/ui/Button';
import { CalloutCard } from '../components/ui/CalloutCard';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { Icon } from '../components/ui/Icon';
import { StoreLogo } from '../components/ui/StoreLogo';
import { ThemedStatusBar } from '../components/ui/ThemedStatusBar';
import { FavoriteStore, useFavoriteStores } from '../context/FavoriteStoresContext';
import { useInterFonts } from '../hooks/useInterFonts';
import { getStores } from '../services/api';
import { MAX_SEARCH_LENGTH } from '../services/searchApi';
import { createThemedStyles, iconSizes, radii, search as sizes, shadows, spacing, useTheme } from '../theme';

const COLUMNS = 4;

/** Finds "Beauté" for "beaute". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .trim();

/** Every store chain, with a heart on the favourites. A tap adds or removes one and is kept at once. */
export const EditFavoritesScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const bottomSpace = useTabBarClearance() + spacing['2xl'];
  const favorites = useFavoriteStores();
  /** Null until the first answer from the API or the cache. */
  const [stores, setStores] = useState<FavoriteStore[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    const show = (list: FavoriteStore[]) => active && setStores(list);
    getStores(show)
      .then(show)
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  const shown = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return (stores ?? []).filter(({ name }) => words.every((word) => plain(name).includes(word)));
  }, [stores, query]);

  const { has, toggle } = favorites;
  const renderStore = useCallback(
    ({ item }: { item: FavoriteStore }) => {
      const selected = has(item.merchantId);
      return (
        <TouchableOpacity
          onPress={() => toggle(item)}
          activeOpacity={0.7}
          style={styles.store}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          aria-checked={selected}
          accessibilityLabel={`${item.name}, favourite store`}
        >
          <View>
            <StoreLogo {...item} />
            {selected ? (
              <View style={styles.heart}>
                <Icon name="heart" filled size={iconSizes.compact} color={colors.favourite} />
              </View>
            ) : null}
          </View>
          <Text style={[styles.name, selected ? fonts.bold : fonts.regular]} numberOfLines={2} maxFontSizeMultiplier={1.6}>
            {item.name}
          </Text>
        </TouchableOpacity>
      );
    },
    [has, toggle, styles, fonts, colors],
  );

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ThemedStatusBar />
      <TitleHeader
        pinned
        title="Favourite stores"
        onBack={onBack}
        right={
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            style={styles.done}
            accessibilityRole="button"
            accessibilityLabel="Finish choosing favourite stores"
          >
            <Text style={[styles.doneText, fonts.semiBold]}>Done</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.field}>
        <Icon name="search" />
        <TextInput
          style={[styles.input, fonts.regular]}
          placeholder="Find stores"
          placeholderTextColor={colors.textMutedDark}
          value={query}
          onChangeText={setQuery}
          maxLength={MAX_SEARCH_LENGTH}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Find stores"
        />
        {query.length > 0 ? (
          <TouchableOpacity
            onPress={() => setQuery('')}
            hitSlop={CLEAR_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
          >
            <Icon name="x" size={iconSizes.control} color={colors.textMutedDark} />
          </TouchableOpacity>
        ) : null}
      </View>
      <FlatList
        data={shown}
        numColumns={COLUMNS}
        keyExtractor={(store) => store.merchantId}
        renderItem={renderStore}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        ListEmptyComponent={
          stores !== null ? (
            <CalloutCard
              iconName="store"
              title={stores.length > 0 ? 'No store found' : 'No stores yet'}
              subtitle={stores.length > 0 ? 'Check the spelling, or try a shorter name.' : 'Stores show up here as they join Swippe.'}
            />
          ) : failed ? (
            <View style={styles.failed}>
              <CalloutCard
                iconName="wifi-off"
                title="Couldn't load stores"
                subtitle="Check your connection and try again."
              />
              <Button label="Try again" variant="secondary" onPress={retry} />
            </View>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Loading stores" />
          )
        }
      />
    </SafeAreaView>
  );
};

const CLEAR_SLOP = { top: 13, bottom: 13, left: 13, right: 13 };

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  done: {
    minWidth: sizes.touch,
    height: sizes.touch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  doneText: {
    fontSize: sizes.type.body,
    color: colors.primary,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.field.height,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    marginHorizontal: sizes.gutter,
    paddingHorizontal: spacing.lg,
    borderRadius: sizes.field.radius,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: spacing.md,
    fontSize: sizes.type.body,
    color: colors.primaryDark,
    // Web: the field's own border is enough, without the browser's focus ring inside it.
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid' as const, outlineWidth: 0 } : null),
  },
  content: {
    paddingHorizontal: sizes.gutter - spacing.xs,
    paddingTop: spacing.lg,
  },
  store: {
    // A quarter of the row, also when the last row is not full.
    width: `${100 / COLUMNS}%`,
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.xl,
  },
  heart: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.sm,
    width: sizes.heartBadge,
    height: sizes.heartBadge,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  name: {
    fontSize: sizes.type.small,
    textAlign: 'center',
    color: colors.primaryDark,
  },
  failed: {
    gap: spacing.sm,
  },
}));
