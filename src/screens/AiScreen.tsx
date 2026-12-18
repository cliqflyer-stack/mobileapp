import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Platform,
  Alert,
  Image,
  Keyboard,
  LayoutRectangle,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { SvgXml } from 'react-native-svg';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { AiProductMatch, AiSearchResponse, optionAsMatch } from '../data/aiAssistantData';
import { useShoppingList } from '../context/ShoppingListContext';
import { ApiError } from '../services/http';
import { searchShopping } from '../services/aiSearch';
import { searchByKeywords } from '../services/aiSearchFallback';
import { AiEmptyArt } from '../components/ai/AiEmptyArt';
import { AiEmptyState } from '../components/ai/AiEmptyState';
import { AiResultsSkeleton } from '../components/ai/AiResultsSkeleton';
import { AiSwipeDownArea, AiSwipeDownScrollView } from '../components/ai/AiSwipeDownArea';
import { AiGlassBackButton } from '../components/ai/AiGlassBackButton';
import { AiSendButton } from '../components/ai/AiSendButton';
import { AiProductComparisonCard } from '../components/ai/AiProductComparisonCard';
import { AiBasketCard } from '../components/ai/AiBasketCard';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { KeyboardSafeScrollView } from '../components/ui/KeyboardSafeView';
import { AiHomeComposer } from '../components/ai/AiHomeComposer';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { aiHome, aiTransitionMotion, colors, fontFamilies, radii, spacing } from '../theme';
import * as icons from '../components/ai/aiResultsSvgs';
import { mic } from '../components/ai/aiHomeSvgs';
import { useVoiceInput } from '../hooks/useVoiceInput';

const { wordmark, resultsHeader, touchTarget } = aiHome;
const TRANSITION_EASING = Easing.bezier(...aiTransitionMotion.easing);
/** Where the centre of the visible lettering sits relative to the centre of the padded PNG. */
const INK_OFFSET_X = (wordmark.inkCenter.x - 0.5) * wordmark.width;
const INK_OFFSET_Y = (wordmark.inkCenter.y - 0.5) * wordmark.height;
/** Vertical centre of the results header row, below the top inset. */
const HEADER_CENTER_FROM_INSET = spacing.sm + touchTarget / 2;

const { results } = aiHome;
/** Edit search is drawn 32pt tall as in Figma; this grows the touch area to 44pt. */
const editHitSlop = { top: 6, bottom: 6, left: 6, right: 6 };
const RETRY_MESSAGE = 'Something went wrong while searching. Please try again.';
/** Longest sentence the API accepts. */
const MAX_QUERY_LENGTH = 300;
/**
 * Failures that are about reaching the search service, not about what was typed: no connection or a
 * timeout (0), the route missing (404), too many requests (429) and server errors.
 */
const isServiceFailure = (err: ApiError) => [0, 404, 429].includes(err.status) || err.status >= 500;
/** Searches offered when nothing was found. Same wording as the chips on the home view. */
const TRY_INSTEAD = ['Pepsi & Coke deals', 'Milk & bread', 'Weekly essentials'];

type SearchState =
  | { phase: 'loading'; query: string }
  | { phase: 'ready'; data: AiSearchResponse }
  | { phase: 'error'; query: string; message: string };

/** The results as they were when a flyer was opened from them. Memory only, never stored. */
export interface AiSession {
  data: AiSearchResponse;
  onlyStore: { merchantId: string; name: string } | null;
  searchQuery: string;
  followUpQuery: string;
  scrollY: number;
}

interface AiScreenProps {
  onBack: () => void;
  /** Opens the flyer a product was found in, with that product focused when it has a hotspot. */
  onViewFlyer: (flyerId: string, productId?: string) => void;
  /** Opens the shopping list. */
  onOpenList: () => void;
  /** City slug picked on the neighbourhood screen; limits the search to that city's flyers. */
  cityId?: string;
  /** Words to start with in the home view's field, read once. */
  loadDraft: () => string;
  /** Results saved on the way to a flyer, read once when the screen comes back. */
  loadSession: () => AiSession | null;
  /** Keeps the results for that return, or drops them with null. */
  saveSession: (session: AiSession | null) => void;
}

export const AiScreen: React.FC<AiScreenProps> = ({
  onBack,
  onViewFlyer,
  onOpenList,
  cityId,
  loadDraft,
  loadSession,
  saveSession,
}) => {
  // Results left behind for a flyer: show them at once, with no search and no opening animation.
  const [resumed] = useState(loadSession);
  // 'composer' matches Figma 67:1435; 'results' matches Figma 67:955
  const [viewMode, setViewMode] = useState<'composer' | 'results'>(resumed ? 'results' : 'composer');
  // The results sheet only exists while it is on screen or on its way out.
  const [sheetMounted, setSheetMounted] = useState(resumed !== null);
  const [searchQuery, setSearchQuery] = useState(() => resumed?.searchQuery ?? loadDraft());
  const [followUpQuery, setFollowUpQuery] = useState(resumed?.followUpQuery ?? '');
  const [search, setSearch] = useState<SearchState>(
    resumed ? { phase: 'ready', data: resumed.data } : { phase: 'loading', query: '' },
  );
  // Set when the shopper narrows the comparison to one store.
  const [onlyStore, setOnlyStore] = useState<{ merchantId: string; name: string } | null>(
    resumed?.onlyStore ?? null,
  );

  const list = useShoppingList();
  const listCount = list.items.length;

  // Until Inter is ready the system font shows; the faces are small and load while the home view is up.
  useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  // One value drives the whole transition: 0 = home, 1 = results. The sheet and the logo both
  // read it on the UI thread, so they cannot drift apart.
  const progress = useSharedValue(resumed ? 1 : 0);
  const reduceMotionValue = useSharedValue(reduceMotion);
  const rootWidth = useSharedValue(windowSize.width);
  const rootHeight = useSharedValue(windowSize.height);
  // Where the wordmark sits on the home view (centre of its image box) and how large it is there.
  const homeX = useSharedValue(windowSize.width / 2 + wordmark.offsetX);
  const homeY = useSharedValue(windowSize.height * 0.4 + wordmark.offsetY);
  const homeScale = useSharedValue(1);

  const mounted = useRef(true);
  const transitioning = useRef(false);
  const animatedMode = useRef<'composer' | 'results'>(resumed ? 'results' : 'composer');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(resumed?.scrollY ?? 0);
  /** Where a resumed list still has to be moved to, once it is tall enough. */
  const pendingScroll = useRef(resumed?.scrollY ?? 0);
  const reduceMotionRef = useRef(reduceMotion);
  // Only the newest request may update the screen; older replies are dropped.
  const requestId = useRef(0);

  useEffect(() => {
    reduceMotionValue.value = reduceMotion;
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion, reduceMotionValue]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleTransitionEnd = useCallback((target: 0 | 1) => {
    transitioning.current = false;
    if (mounted.current && target === 0) setSheetMounted(false);
  }, []);

  // Runs after the sheet has been committed, so the first frames are not spent mounting it.
  useEffect(() => {
    if (animatedMode.current === viewMode) return;
    animatedMode.current = viewMode;
    const target = viewMode === 'results' ? 1 : 0;
    progress.value = withTiming(
      target,
      {
        duration: reduceMotionRef.current ? aiTransitionMotion.reducedDuration : aiTransitionMotion.duration,
        easing: TRANSITION_EASING,
      },
      (finished) => {
        if (finished) scheduleOnRN(handleTransitionEnd, target);
      },
    );
  }, [viewMode, progress, handleTransitionEnd]);

  const handleRootLayout = (event: LayoutChangeEvent) => {
    rootWidth.value = event.nativeEvent.layout.width;
    rootHeight.value = event.nativeEvent.layout.height;
  };

  const handleWordmarkAreaLayout = (area: LayoutRectangle) => {
    homeX.value = area.x + area.width / 2 + wordmark.offsetX;
    homeY.value = area.y + area.height / 2 + wordmark.offsetY;
    // On short screens (keyboard open) the wordmark shrinks to fit the free area.
    homeScale.value = Math.min(1, area.height / wordmark.height);
  };

  const sheetStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (reduceMotionValue.value) {
      return { opacity: p, transform: [{ translateY: 0 }] };
    }
    return {
      opacity: 1,
      transform: [{ translateY: interpolate(p, [0, 1], [rootHeight.value, 0]) }],
    };
  });

  /** The added-products icon stays in place and appears as the results arrive. */
  const notesStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const logoStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const headerScale = resultsHeader.logoScale;
    // Image-centre of the wordmark in the header, so that its lettering is centred on the row.
    const headerX = rootWidth.value / 2 - headerScale * INK_OFFSET_X;
    const headerY = insets.top + HEADER_CENTER_FROM_INSET - headerScale * INK_OFFSET_Y;

    if (reduceMotionValue.value) {
      // No movement: swap poses while the logo is fully faded out.
      const atHeader = p >= 0.5;
      return {
        opacity: Math.abs(p - 0.5) * 2,
        transform: [
          { translateX: (atHeader ? headerX : homeX.value) - wordmark.width / 2 },
          { translateY: (atHeader ? headerY : homeY.value) - wordmark.height / 2 },
          { scale: atHeader ? headerScale : homeScale.value },
        ],
      };
    }
    return {
      opacity: 1,
      transform: [
        { translateX: interpolate(p, [0, 1], [homeX.value, headerX]) - wordmark.width / 2 },
        { translateY: interpolate(p, [0, 1], [homeY.value, headerY]) - wordmark.height / 2 },
        { scale: interpolate(p, [0, 1], [homeScale.value, headerScale]) },
      ],
    };
  });

  const showToast = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const showVoiceError = (message: string) => showToast('Voice input', message);
  const searchVoice = useVoiceInput({
    value: searchQuery,
    onChangeText: setSearchQuery,
    maxLength: aiHome.maxQueryLength,
    onError: showVoiceError,
  });
  const followUpVoice = useVoiceInput({
    value: followUpQuery,
    onChangeText: setFollowUpQuery,
    maxLength: aiHome.maxQueryLength,
    onError: showVoiceError,
  });

  const runSearch = useCallback(
    async (query: string, merchantId?: string) => {
      const id = ++requestId.current;
      setSearch({ phase: 'loading', query });
      const request = { query, cityId, merchantId };
      try {
        const data = await searchShopping(request);
        if (id === requestId.current && mounted.current) setSearch({ phase: 'ready', data });
      } catch (err) {
        // Before giving up, look for the words of the sentence in the flyers we can still read.
        const fallback =
          err instanceof ApiError && isServiceFailure(err)
            ? await searchByKeywords(request).catch(() => null)
            : null;
        if (id === requestId.current && mounted.current) {
          if (fallback) {
            setSearch({ phase: 'ready', data: fallback });
            return;
          }
          setSearch({
            phase: 'error',
            query,
            message: err instanceof ApiError ? err.message : RETRY_MESSAGE,
          });
        }
      }
    },
    [cityId],
  );

  /** Search again from inside the results (follow-up, suggestion, store filter): no transition. */
  const searchAgain = (query: string, store: { merchantId: string; name: string } | null = onlyStore) => {
    setOnlyStore(store);
    void runSearch(query, store?.merchantId);
  };

  const handleSubmitSearch = (query: string) => {
    // A second tap while the transition runs is ignored.
    if (transitioning.current) return;
    transitioning.current = true;
    searchVoice.cancel();
    Keyboard.dismiss();
    setOnlyStore(null);
    scrollY.current = 0; // the new list starts at the top
    pendingScroll.current = 0;
    void runSearch(query);
    setSheetMounted(true);
    setViewMode('results');
  };

  const handleBackToComposer = () => {
    if (transitioning.current) return;
    transitioning.current = true;
    followUpVoice.cancel();
    Keyboard.dismiss();
    requestId.current += 1; // a reply still on its way is no longer wanted
    saveSession(null); // closed results do not come back
    setViewMode('composer');
  };

  /** Keeps the results for when the shopper comes back from another screen. */
  const keepResults = () => {
    if (search.phase === 'ready') {
      saveSession({
        data: search.data,
        onlyStore,
        searchQuery,
        followUpQuery,
        scrollY: scrollY.current,
      });
    }
  };

  const handleViewFlyer = (flyerId: string, productId: string) => {
    keepResults();
    onViewFlyer(flyerId, productId);
  };

  const handleOpenList = () => {
    keepResults();
    onOpenList();
  };

  const handleResultsScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
  };

  const restoreScroll = (_width: number, height: number) => {
    if (pendingScroll.current <= 0 || height <= pendingScroll.current) return;
    scrollRef.current?.scrollTo({ y: pendingScroll.current, animated: false });
    pendingScroll.current = 0;
  };

  // The home view has no tab bar. On the results, tapping SwippeAI again goes back to the home view.
  useTabBarOptions({ hidden: viewMode !== 'results', onReselect: handleBackToComposer });

  /** The one back button: from the results to the home view, and from there out of the AI screen. */
  const handleHeaderBack = () => {
    if (viewMode === 'results') handleBackToComposer();
    // A second tap while the results are still leaving must not leave the screen as well.
    else if (!transitioning.current) onBack();
  };

  const currentQuery = search.phase === 'ready' ? search.data.query : search.query;

  const handleFollowUpSend = () => {
    const extra = followUpQuery.trim();
    if (!extra || search.phase === 'loading') return;
    const merged = `${currentQuery.replace(/[\s.!?]+$/, '')}. ${extra}`;
    followUpVoice.cancel();
    Keyboard.dismiss();
    setFollowUpQuery('');
    searchAgain(merged.length <= MAX_QUERY_LENGTH ? merged : extra);
  };

  const addMatch = ({ product, best, priceCents }: AiProductMatch) =>
    list.add({
      productId: product.id,
      flyerId: best.flyerId,
      merchantId: best.merchantId,
      merchantName: best.merchantName,
      name: product.name,
      brand: product.brand,
      unit: product.unit || null,
      imageUrl: product.imageUrl,
      priceCents,
      source: 'ai',
    });

  const handleAddAllToList = (data: AiSearchResponse) => {
    if (!data.basket) return;
    const inBasket = new Set(data.basket.items.map((item) => item.itemId));
    const best = data.matches.filter((match) => inBasket.has(match.itemId));
    // Stops at the first one that does not fit; the list has then said that it is full.
    if (!best.every(addMatch)) return;
    showToast(
      'Added to List',
      `All ${data.basket.itemCount} items ($${(data.basket.totalCents / 100).toFixed(2)} ${data.basket.currency}) added to your shopping list!`,
    );
  };

  const handleSaveToHistory = () => {
    showToast('Saved to History', 'Search picks saved to your history for fast re-ordering.');
  };

  const handleToggleAdd = (match: AiProductMatch) => {
    const { id, name } = match.product;
    if (list.has(id)) list.remove(id);
    else if (addMatch(match)) showToast('Item Added', `${name} added to your shopping list.`);
  };

  const renderQueryCard = (
    query: string,
    detected: number | null,
    pendingText = 'Searching current flyers…',
    detectedNote = 'detected',
  ) => (
    <View style={styles.queryCard}>
      <View style={styles.queryHeader}>
        <Text style={styles.eyebrow}>YOUR SHOPPING REQUEST</Text>
        <SvgXml xml={icons.search} {...icons.iconSize.search} />
      </View>
      <Text style={styles.queryText}>{query}</Text>
      <View style={styles.queryFooter}>
        <Text style={styles.queryStatus}>
          {detected == null
            ? pendingText
            : `Sent · ${detected} ${detected === 1 ? 'product' : 'products'} ${detectedNote}`}
        </Text>
        <TouchableOpacity
          onPress={handleBackToComposer}
          activeOpacity={0.7}
          hitSlop={editHitSlop}
          style={styles.editSearch}
          accessibilityRole="button"
          accessibilityLabel="Edit search"
        >
          <Text style={styles.editSearchText}>Edit search</Text>
          <SvgXml xml={icons.pencil} {...icons.iconSize.pencil} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderFollowUp = (data: AiSearchResponse) => (
    <View style={styles.followUp}>
      <Text style={styles.followUpTitle} accessibilityRole="header">
        Anything else on your list?
      </Text>
      {onlyStore ? (
        <TouchableOpacity
          style={styles.suggestionTarget}
          activeOpacity={0.7}
          onPress={() => searchAgain(data.query, null)}
          accessibilityRole="button"
          accessibilityLabel="Compare all stores"
        >
          <View style={styles.suggestion}>
            <Text style={styles.suggestionText}>Compare all stores</Text>
          </View>
        </TouchableOpacity>
      ) : (
        data.shopOnlyAt && (
          <TouchableOpacity
            style={styles.suggestionTarget}
            activeOpacity={0.7}
            onPress={() => searchAgain(data.query, data.shopOnlyAt)}
            accessibilityRole="button"
            accessibilityLabel={`Only shop at ${data.shopOnlyAt.name}`}
          >
            <View style={styles.suggestion}>
              <Text style={styles.suggestionText}>What if I shop only at {data.shopOnlyAt.name}?</Text>
            </View>
          </TouchableOpacity>
        )
      )}
      <View style={styles.composer}>
        <TextInput
          style={styles.composerInput}
          placeholder={
            followUpVoice.isListening
              ? 'Listening…'
              : 'Ask for another product, a different size, or fewer store stops…'
          }
          placeholderTextColor={colors.aiTextMuted}
          value={followUpQuery}
          onChangeText={(text) => {
            followUpVoice.cancel(); // what is typed wins over what is still being heard
            setFollowUpQuery(text);
          }}
          onSubmitEditing={handleFollowUpSend}
          returnKeyType="send"
          maxLength={aiHome.maxQueryLength}
          multiline
          blurOnSubmit
          accessibilityLabel="Ask for another product, a different size, or fewer store stops"
        />
        <View style={styles.composerControls}>
          <Text style={styles.composerLabel}>Ask Swippe AI</Text>
          <View style={styles.composerActions}>
            <TouchableOpacity
              style={[styles.micFollowUp, followUpVoice.isListening && styles.micListening]}
              onPress={followUpVoice.toggle}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={followUpVoice.isListening ? 'Stop voice input' : 'Voice input'}
              accessibilityState={{ selected: followUpVoice.isListening }}
            >
              <SvgXml xml={mic} />
            </TouchableOpacity>
            <AiSendButton onPress={handleFollowUpSend} disabled={!followUpQuery.trim()} />
          </View>
        </View>
      </View>
    </View>
  );

  const renderResults = () => {
    if (search.phase === 'loading') {
      return (
        <View style={styles.conversation}>
          {renderQueryCard(search.query, null)}
          <AiResultsSkeleton />
        </View>
      );
    }

    if (search.phase === 'error') {
      return (
        <View style={styles.conversation}>
          {renderQueryCard(search.query, null, 'Search didn’t finish')}
          <AiEmptyState
            title="We couldn’t finish that search"
            message={search.message}
            primaryLabel="Try again"
            onPrimary={() => searchAgain(search.query)}
            secondaryLabel="Edit search"
            onSecondary={handleBackToComposer}
          />
        </View>
      );
    }

    const data = search.data;
    if (data.status === 'none' || data.status === 'no_items') {
      return (
        <View style={styles.conversation}>
          {renderQueryCard(data.query, data.items.length)}
          <AiEmptyState
            title={data.assistantTitle}
            message={data.assistantSummary}
            tips={
              data.status === 'none'
                ? [
                    'Use the product or brand name, like “Pepsi” or “2% milk”',
                    'Search one item at a time to narrow it down',
                  ]
                : undefined
            }
            primaryLabel="Try another search"
            onPrimary={handleBackToComposer}
            secondaryLabel={onlyStore ? 'Compare all stores' : undefined}
            onSecondary={onlyStore ? () => searchAgain(data.query, null) : undefined}
            suggestions={TRY_INSTEAD}
            onSuggestion={(query) => searchAgain(query, null)}
          />
        </View>
      );
    }

    const flyerCount = new Set(
      data.matches.flatMap((m) =>
        [m.best, ...m.alternatives, ...(m.others ?? []).map((o) => o.offer)].map((offer) => offer.flyerId),
      ),
    ).size;

    return (
      <>
        <View style={styles.conversation}>
          {renderQueryCard(
            data.query,
            data.items.length,
            undefined,
            data.matchedBy === 'keywords' ? 'matched by word' : undefined,
          )}

          <View style={styles.chips}>
            {data.items.map((item) => (
              <View key={item.id} style={styles.chip}>
                <Text style={styles.chipText}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.assistantCard}>
            <View style={styles.assistantTitleRow}>
              <SvgXml xml={icons.aiEmblem} {...icons.iconSize.aiEmblem} />
              <Text style={styles.assistantTitle} accessibilityRole="header">
                {data.assistantTitle}
              </Text>
            </View>
            <Text style={styles.assistantBody}>{data.assistantSummary}</Text>
            {data.offline && (
              <TouchableOpacity
                style={styles.suggestionTarget}
                activeOpacity={0.7}
                onPress={() => searchAgain(data.query)}
                accessibilityRole="button"
                accessibilityLabel="Try smart search again"
              >
                <View style={styles.suggestion}>
                  <Text style={styles.suggestionText}>Try smart search again</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.disclaimer}>{data.disclaimer}</Text>
        </View>

        <View style={styles.recommendations}>
          <View style={styles.results}>
            <View style={styles.sectionHeading}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  {data.matchedBy === 'keywords'
                    ? 'Products for your words'
                    : `Your ${data.matches.length} best ${data.matches.length === 1 ? 'match' : 'matches'}`}
                </Text>
                <Text style={styles.sectionCount}>
                  {data.matchedBy === 'keywords'
                    ? `${data.matches.length} found`
                    : `${data.matches.length} of ${data.items.length} found`}
                </Text>
              </View>
              <Text style={styles.sectionSub}>
                {flyerCount} {flyerCount === 1 ? 'flyer' : 'flyers'}
                {data.matchedBy === 'keywords' ? ' · check each is what you meant' : ' compared · best price for each item'}
              </Text>
            </View>

            {data.matches.map((match) => (
              <React.Fragment key={match.itemId}>
                <AiProductComparisonCard
                  match={match}
                  onViewFlyer={handleViewFlyer}
                  isAdded={list.has(match.product.id)}
                  onToggleAdd={handleToggleAdd}
                />
                {match.others && match.others.length > 0 && (
                  <>
                    <Text style={styles.sectionSub} accessibilityRole="header">
                      Also matching “{match.label}”
                    </Text>
                    {match.others.map((option) => (
                      <AiProductComparisonCard
                        key={option.product.id}
                        match={optionAsMatch(match, option)}
                        onViewFlyer={handleViewFlyer}
                        isAdded={list.has(option.product.id)}
                        onToggleAdd={handleToggleAdd}
                      />
                    ))}
                  </>
                )}
              </React.Fragment>
            ))}

            {data.notFound.length > 0 && (
              <View style={styles.notFoundCard}>
                <AiEmptyArt size={results.thumb} />
                <View style={styles.notFoundText}>
                  <Text style={styles.notFoundTitle} accessibilityRole="header">
                    Not found this week
                  </Text>
                  <Text style={styles.notFoundBody}>{data.notFound.map((n) => n.label).join(', ')}</Text>
                  <Text style={styles.notFoundHint}>Try a different brand or a simpler name.</Text>
                </View>
              </View>
            )}
          </View>

          {data.basket && (
            <AiBasketCard
              basket={data.basket}
              onAddAllToList={() => handleAddAllToList(data)}
              onSaveToHistory={handleSaveToHistory}
            />
          )}
        </View>

        {renderFollowUp(data)}
      </>
    );
  };

  const isResults = viewMode === 'results';
  const headerHeight = insets.top + spacing.sm * 2 + touchTarget;

  return (
    <View style={styles.root} onLayout={handleRootLayout}>
      {/* Home view (Figma 67:1435). Stays mounted underneath the results sheet. */}
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents={isResults ? 'none' : 'auto'}
        aria-hidden={isResults}
      >
        <AiHomeComposer
          query={searchQuery}
          onChangeQuery={(text) => {
            searchVoice.cancel(); // what is typed wins over what is still being heard
            setSearchQuery(text);
          }}
          onSubmit={handleSubmitSearch}
          onVoiceSearch={searchVoice.toggle}
          isListening={searchVoice.isListening}
          onWordmarkAreaLayout={handleWordmarkAreaLayout}
        />
      </View>

      {/* Results view (Figma 67:955), a sheet that slides up from the bottom. It has no backdrop of
          its own: the home background shows behind the header, so dragging it leaves no seam. */}
      {sheetMounted && (
        <Animated.View
          style={[styles.resultsContainer, sheetStyle]}
          pointerEvents={isResults ? 'auto' : 'none'}
          aria-hidden={!isResults}
        >
          <AiSwipeDownArea
            progress={progress}
            travel={rootHeight}
            headerHeight={headerHeight}
            follow={!reduceMotion}
            onClose={handleBackToComposer}
          >
            {/* Clear room for the header. A drag that starts here pulls the results down. */}
            <View style={{ height: headerHeight }} />

            <KeyboardSafeScrollView
              ScrollComponent={AiSwipeDownScrollView}
              containerStyle={styles.sheetBody}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              ref={scrollRef}
              onScroll={handleResultsScroll}
              onContentSizeChange={restoreScroll}
              scrollEventThrottle={16}
            >
              {renderResults()}
            </KeyboardSafeScrollView>
          </AiSwipeDownArea>
        </Animated.View>
      )}

      {/* One header for both views. It never moves; the added-products icon fades in with the results.
          The wordmark is drawn over its middle by the overlay below. */}
      <View style={[styles.headerRow, { top: insets.top }]} pointerEvents="box-none">
        <AiGlassBackButton
          onPress={handleHeaderBack}
          accessibilityLabel={isResults ? 'Back to search' : 'Back to shopping'}
        />
        <Animated.View style={notesStyle} pointerEvents={isResults ? 'auto' : 'none'} aria-hidden={!isResults}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            disabled={!isResults}
            onPress={handleOpenList}
            accessibilityRole="button"
            accessibilityLabel={`Shopping list, ${listCount} ${listCount === 1 ? 'item' : 'items'}`}
          >
            <View style={styles.notes}>
              <View style={styles.notesIcon}>
                <SvgXml xml={icons.notes} {...icons.iconSize.notes} />
              </View>
              {listCount > 0 && (
                <View style={styles.notesBadge}>
                  <Text style={styles.notesBadgeText} maxFontSizeMultiplier={1.2}>
                    {listCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* The wordmark is one element for the whole transition: centre of home -> results header. */}
      <Animated.View pointerEvents="none" style={[styles.logo, logoStyle]}>
        <Image
          source={require('../../assets/images/ai/home/wordmark.png')}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="Swippe"
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  resultsContainer: { ...StyleSheet.absoluteFill },
  // Row height and padding fix where the header centre is; the logo overlay depends on them.
  headerRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: aiHome.gutter,
    paddingVertical: spacing.sm,
  },
  headerButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notes: { width: results.notes.width, height: results.notes.height },
  notesIcon: { position: 'absolute', left: 0, bottom: 0 },
  notesBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: results.notes.badge,
    height: results.notes.badge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.brandRed,
  },
  notesBadgeText: {
    fontFamily: fontFamilies.interExtraBold,
    fontSize: results.type.badge,
    color: colors.textInverse,
  },
  logo: { position: 'absolute', top: 0, left: 0, width: wordmark.width, height: wordmark.height },
  logoImage: { width: wordmark.width, height: wordmark.height },
  sheetBody: {
    flex: 1,
    overflow: 'hidden',
    borderTopLeftRadius: results.sheetRadius,
    borderTopRightRadius: results.sheetRadius,
    backgroundColor: colors.aiSheet,
  },
  scrollContent: {
    gap: results.sectionGap,
    paddingHorizontal: results.edge,
    paddingTop: results.edge,
    // Clears the floating tab bar.
    paddingBottom: spacing['5xl'] * 2,
  },
  conversation: { gap: results.gap },
  recommendations: { gap: results.groupGap },
  results: { gap: spacing.md },
  queryCard: {
    gap: spacing.md,
    padding: results.cardPadding,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  queryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: fontFamilies.interBold, fontSize: results.type.micro, color: colors.aiButton },
  queryText: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.query,
    lineHeight: results.type.queryLine,
    color: colors.aiInk,
  },
  queryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  queryStatus: {
    flex: 1,
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.eyebrow,
    color: colors.aiTextMuted,
  },
  editSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm - 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.aiEditPill,
  },
  editSearchText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.small,
    color: colors.aiButton,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm - 2,
    borderRadius: radii.full,
    backgroundColor: colors.aiChip,
  },
  chipText: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.eyebrow, color: colors.aiInk },
  assistantCard: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: results.edge,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  assistantTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  assistantTitle: {
    flex: 1,
    fontFamily: fontFamilies.interBold,
    fontSize: results.type.title,
    color: colors.aiInk,
  },
  assistantBody: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.body,
    lineHeight: results.type.bodyLine,
    color: colors.aiInk,
  },
  disclaimer: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.eyebrow,
    lineHeight: 15,
    color: colors.aiTextMuted,
  },
  sectionHeading: { gap: 5 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: fontFamilies.interBold,
    fontSize: results.type.heading,
    color: colors.aiInk,
  },
  sectionCount: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.small,
    color: colors.aiButton,
  },
  sectionSub: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    lineHeight: 17,
    color: colors.aiTextMuted,
  },
  notFoundCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: results.cardPadding,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  notFoundText: { flex: 1, gap: spacing.xs },
  notFoundTitle: { fontFamily: fontFamilies.interBold, fontSize: results.type.heading, color: colors.aiInk },
  notFoundBody: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.body, color: colors.aiInk },
  notFoundHint: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    color: colors.aiTextMuted,
  },
  followUp: { gap: spacing.md },
  followUpTitle: { fontFamily: fontFamilies.interBold, fontSize: results.type.heading, color: colors.aiInk },
  suggestionTarget: {
    minHeight: touchTarget,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  suggestion: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 1,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.aiBorder,
  },
  suggestionText: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    color: colors.aiButton,
  },
  composer: {
    gap: spacing.md,
    padding: spacing.lg - 2,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.aiBorder,
    backgroundColor: colors.surfaceWhite,
  },
  composerInput: {
    minHeight: 40,
    padding: 0,
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.body,
    lineHeight: results.type.bodyLine,
    color: colors.aiInk,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  composerControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  composerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  micFollowUp: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micListening: { backgroundColor: colors.accentLime },
  composerLabel: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.eyebrow,
    color: colors.aiTextMuted,
  },
});
