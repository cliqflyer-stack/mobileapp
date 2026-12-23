import React, { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { ThemedStatusBar } from '../components/ui/ThemedStatusBar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiEmptyState } from '../components/ai/AiEmptyState';
import { HistorySearchCard } from '../components/ai/HistorySearchCard';
import { ListNotice } from '../components/list/ListNotice';
import { BackLink } from '../components/ui/AppHeader';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { ScreenFocusContext } from '../components/ui/TabBarHost';
import { useAuth } from '../context/AuthContext';
import { useSearchHistory } from '../context/SearchHistoryContext';
import { useShoppingList } from '../context/ShoppingListContext';
import type { ListProduct } from '../data/listData';
import { useInterFonts } from '../hooks/useInterFonts';
import { confirmAction } from '../services/feedback';
import { createThemedStyles, aiHome, spacing, useTheme } from '../theme';

const { results, touchTarget, gutter } = aiHome;

interface SearchHistoryScreenProps {
  onBack: () => void;
  /** Opens a flyer, with the product focused. */
  onViewFlyer: (flyerId: string, productId: string) => void;
  /** Runs an earlier search again. */
  onSearch: (query: string) => void;
  onSignIn: () => void;
}

/** The earlier SwippeAI searches, newest first, with what they found. */
export const SearchHistoryScreen: React.FC<SearchHistoryScreenProps> = ({
  onBack,
  onViewFlyer,
  onSearch,
  onSignIn,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const bottomSpace = useTabBarClearance();
  const signedIn = useAuth().status === 'signedIn';
  const { searches, status, stale, refresh, remove, clear } = useSearchHistory();
  const list = useShoppingList();
  const focused = useContext(ScreenFocusContext);
  const [pulling, setPulling] = useState(false);

  // Offers end and other phones add searches, so this is checked on every visit.
  useEffect(() => {
    if (focused) void refresh();
  }, [focused, refresh]);

  const pull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  const askToClear = async () => {
    const sure = await confirmAction(
      'Clear search history?',
      signedIn ? 'This removes it from all your devices.' : 'This removes it from this phone.',
      'Clear',
    );
    if (sure) void clear();
  };

  const toggleAdd = (product: ListProduct) => {
    if (list.has(product.productId)) {
      list.remove(product.productId);
      return;
    }
    const { productId, flyerId, merchantId, merchantName, name, brand, unit, imageUrl, priceCents } = product;
    list.add({ productId, flyerId, merchantId, merchantName, name, brand, unit, imageUrl, priceCents, source: 'ai' });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ThemedStatusBar />
      <View style={styles.header}>
        <View style={styles.side}>
          <BackLink onPress={onBack} label="SwippeAI" />
        </View>
        <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
          Search history
        </Text>
        <View style={[styles.side, styles.sideEnd]}>
          {searches.length > 0 ? (
            <TouchableOpacity
              onPress={() => void askToClear()}
              activeOpacity={0.7}
              style={styles.clear}
              accessibilityRole="button"
              accessibilityLabel="Clear search history"
            >
              <Text style={[styles.clearText, fonts.semiBold]}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <FlatList
        data={searches}
        keyExtractor={(search) => search.id}
        renderItem={({ item }) => (
          <HistorySearchCard
            search={item}
            isAdded={list.has}
            onViewFlyer={onViewFlyer}
            onToggleAdd={toggleAdd}
            onSearchAgain={onSearch}
            onRemove={remove}
          />
        )}
        initialNumToRender={4}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={pulling} onRefresh={() => void pull()} tintColor={colors.aiButton} />
        }
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + spacing.lg }]}
        ListHeaderComponent={
          <View style={styles.notices}>
            {stale && (
              <ListNotice icon="wifi-off">
                Couldn’t update your history. Prices and dates may be out of date.
              </ListNotice>
            )}
            {!signedIn && (
              <View style={styles.signIn}>
                <Text style={[styles.signInText, fonts.regular]}>
                  Your history is only on this phone. Sign in to see it on all your devices.
                </Text>
                <TouchableOpacity
                  onPress={onSignIn}
                  activeOpacity={0.7}
                  style={styles.signInButton}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in"
                >
                  <Text style={[styles.clearText, fonts.semiBold]}>Sign in</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          status === 'loading' ? (
            <ActivityIndicator
              size="large"
              color={colors.aiButton}
              style={styles.loading}
              accessibilityLabel="Loading search history"
            />
          ) : status === 'error' ? (
            <AiEmptyState
              title="Couldn’t load your history"
              message="Check your connection and try again."
              primaryLabel="Try again"
              onPrimary={() => void refresh()}
            />
          ) : (
            <AiEmptyState
              title="No searches yet"
              message="What you search for with SwippeAI shows up here, with the products it found."
              primaryLabel="Start a search"
              onPrimary={onBack}
            />
          )
        }
      />
    </SafeAreaView>
  );
};

const useStyles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.aiSheet },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: gutter,
    paddingVertical: spacing.sm,
  },
  // Equal sides keep the title in the middle, whatever is beside it.
  side: { flex: 1 },
  sideEnd: { alignItems: 'flex-end' },
  title: { textAlign: 'center', fontSize: results.type.heading, color: colors.aiInk },
  clear: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'flex-end', justifyContent: 'center' },
  clearText: { fontSize: results.type.body, color: colors.aiButton },
  content: { gap: results.gap, paddingHorizontal: results.edge, paddingTop: spacing.sm },
  notices: { gap: spacing.md },
  signIn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  signInText: {
    flex: 1,
    fontSize: results.type.small,
    lineHeight: results.type.smallLine,
    color: colors.aiTextMuted,
  },
  signInButton: { minHeight: touchTarget, justifyContent: 'center' },
  loading: { marginTop: spacing['5xl'] },
}));
