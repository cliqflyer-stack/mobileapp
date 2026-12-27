import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { View, Alert, Platform, BackHandler } from 'react-native';
import * as Linking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NeighborhoodScreen,
  CreateAccountScreen,
  SignInOptionsScreen,
  EmailSignInScreen,
  ForgotPasswordScreen,
  ResetPasswordScreen,
  ExploreScreen,
  AccountScreen,
  HelpScreen,
  AboutScreen,
  AppearanceScreen,
  DeleteAccountScreen,
  StoreFlyerScreen,
  StoreScreen,
  WeeklyFlyersScreen,
  MapScreen,
  AiScreen,
  SearchHistoryScreen,
  ListScreen,
  SearchScreen,
  EditFavoritesScreen,
  SearchResultsScreen,
  DealScreen,
} from './src/screens';
import { SmoothScreenTransition, TabBarHost, TabKey } from './src/components/ui';
import type { ListTab } from './src/components/list/ListTabs';
import { newSearchSession, type AiSession } from './src/screens/AiScreen';
import type { ResultsSession } from './src/screens/SearchResultsScreen';
import { NO_FILTERS, type DealFilters, type DealOffer } from './src/data/dealData';
import { AnimatedSplash } from './src/components/splash/AnimatedSplash';
import { AppTour } from './src/components/tour/AppTour';
import { TourTargetsProvider } from './src/components/tour/TourTargets';
import { backAction, currentScreen, initialNavState, navReducer } from './src/navigation/navReducer';
import { useWebHistory } from './src/navigation/useWebHistory';
import { createThemedStyles, ThemeProvider, useTheme } from './src/theme';
import type { StoreRef } from './src/services/searchApi';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ShoppingListProvider } from './src/context/ShoppingListContext';
import { FavoriteStoresProvider } from './src/context/FavoriteStoresContext';
import { SearchHistoryProvider } from './src/context/SearchHistoryContext';
import { WatchlistProvider } from './src/context/WatchlistContext';
import { WatchWordsProvider } from './src/context/WatchWordsContext';
import { authApi } from './src/services/authApi';
import { onPriceAlertOpened, syncPushDevice } from './src/services/push';
import { City, loadSavedCity, locationName, restoreCityForUser } from './src/services/location';
import { SessionUser } from './src/services/session';
import { markTourSeen, shouldShowTour } from './src/services/tour';
import type { ScreenId } from './src/components/ui/ScreenSwitcher';
import { AppLink, parseAppLink } from './src/navigation/links';
import { Category, getProductFlyerId } from './src/services/api';
import { SHARING_QUESTION } from './src/data/helpData';
import { ENV } from './src/config/env';

type DealLink = Exclude<AppLink, { kind: 'reset_password' | 'list_invite' }>;

/** Hosts whose /p/, /f/ and /l/ links open a deal, a flyer or an invitation: production, and whatever API this build talks to. */
const DEAL_HOSTS = ['api.theswippe.com', ENV.API_BASE_URL.replace(/^https?:\/\//i, '').split('/')[0]];

function showFeedback(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
}

/** The tab to highlight on each screen. Screens that are not listed have no tab bar. */
const TAB_FOR_SCREEN: Partial<Record<ScreenId, TabKey>> = {
  explore: 'explore',
  map: 'explore',
  store_flyer: 'explore',
  store: 'explore',
  search: 'explore',
  edit_favorites: 'explore',
  search_results: 'explore',
  deal: 'explore',
  list: 'list',
  ai: 'ai',
  ai_history: 'ai',
  account: 'account',
};

/** Tabs that mean the shopper has left SwippeAI, also when its screen is still behind them. */
const LEAVES_AI: readonly ScreenId[] = ['explore', 'map', 'account'];

/** What the sign-in screens call the screen they go back to. The others say "Back". */
const BACK_LABELS: Partial<Record<ScreenId, string>> = {
  explore: 'Home',
  list: 'Your lists',
  ai_history: 'Search history',
  account: 'Account & settings',
  sign_in_options: 'Sign-in options',
  create_account: 'Create an account',
};

/** Screens the Explore tab leads home from. */
const UNDER_EXPLORE: readonly ScreenId[] = [
  'store_flyer',
  'store',
  'weekly_flyers',
  'search',
  'edit_favorites',
  'search_results',
  'deal',
];

interface FlyerVisit {
  flyerId: string;
  /** The product to zoom to and open once the flyer has loaded. */
  productId: string | null;
  /** The flyers of the list it was opened from, to swipe between. */
  listIds?: readonly string[];
}

interface DealVisit {
  flyerId: string;
  productId: string;
  /** What the screen before already knew about it. */
  preview?: DealOffer;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ShoppingListProvider>
          <WatchlistProvider>
            <WatchWordsProvider>
              <FavoriteStoresProvider>
                <SearchHistoryProvider>
                  <AppShell />
                </SearchHistoryProvider>
              </FavoriteStoresProvider>
            </WatchWordsProvider>
          </WatchlistProvider>
        </ShoppingListProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function AppShell() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { status: authStatus, user, updateUser } = useAuth();
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  // The first-time tour is running, or starts when the splash is gone.
  const [tourOn, setTourOn] = useState(false);
  const [savedCity, setSavedCity] = useState<City | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [nav, dispatch] = useReducer(navReducer, undefined, () => initialNavState());
  // The flyer shown at each depth of the stack: the list can open one flyer on top of another.
  const [flyerVisits, setFlyerVisits] = useState<Readonly<Record<number, FlyerVisit>>>({});
  const [listTab, setListTab] = useState<ListTab>('shopping');
  // An invitation to a shared list. Kept here, so it is still open after signing in for it.
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  // The question the help page opens on.
  const [helpQuestion, setHelpQuestion] = useState<string | undefined>(undefined);
  // The deal shown at each depth of the stack.
  const [dealVisits, setDealVisits] = useState<Readonly<Record<number, DealVisit>>>({});
  // The deal results, kept while something is open on top of them, so Back finds the list as it was.
  const resultsSessionRef = useRef<ResultsSession | null>(null);
  // What the deal results start with: a watched word brings its own settings.
  const [resultFilters, setResultFilters] = useState<DealFilters>(NO_FILTERS);
  // Set on the way to the search page when its field should be ready to type in.
  const searchFocusRef = useRef(false);
  // The words in the search field, kept here so they survive a visit to a result.
  const [searchText, setSearchText] = useState('');
  // The store the map was opened for, from a deal or a flyer.
  const [mapStoreId, setMapStoreId] = useState<string | undefined>(undefined);
  // The franchise or store being looked at, set when arriving from a search result.
  const [selectedStore, setSelectedStore] = useState<StoreRef | null>(null);
  // The category "See all" was tapped in, null for every store.
  const [flyersCategory, setFlyersCategory] = useState<Category | null>(null);
  // Bumped for each deal link, so opening the same link again shows its product again.
  const [flyerScreenCount, setFlyerScreenCount] = useState(0);
  const screen = currentScreen(nav);
  // SwippeAI's last search, kept while a flyer, the list or the history is open on top, so Back
  // returns to it.
  const aiSessionRef = useRef<AiSession | null>(null);
  // Words handed over from the search page, for SwippeAI's own field.
  const aiDraftRef = useRef('');
  const inAiVisit = nav.stack.includes('ai') && !LEAVES_AI.includes(screen);

  // Any other screen means the shopper has left SwippeAI, which then starts fresh.
  useEffect(() => {
    if (inAiVisit) return;
    aiSessionRef.current = null;
    aiDraftRef.current = '';
  }, [inAiVisit]);

  // The hardware back handler and the web history hook read the latest state without resubscribing.
  const navRef = useRef(nav);
  navRef.current = nav;

  // Android hardware back: step through the in-app stack, then exit only from Explore.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const action = backAction(navRef.current);
      if (!action) return false;
      dispatch(action);
      return true;
    });
    return () => sub.remove();
  }, []);

  // Browser Back/Forward on web follow the same stack.
  useWebHistory(nav, dispatch, ready);

  const openFlyer = useCallback((flyerId: string, productId?: string | null, listIds?: readonly string[]) => {
    const { stack } = navRef.current;
    // A flyer opened from a link while one is showing takes its place.
    const depth = currentScreen(navRef.current) === 'store_flyer' ? stack.length - 1 : stack.length;
    setFlyerVisits((visits) => ({ ...visits, [depth]: { flyerId, productId: productId ?? null, listIds } }));
    dispatch({ type: 'push', screen: 'store_flyer' });
  }, []);

  // A shared deal: open its flyer on the product. Back returns to where the shopper was.
  const openDealLink = useCallback(async (link: DealLink) => {
    const flyerId =
      link.kind === 'flyer' ? link.flyerId : await getProductFlyerId(link.productId).catch(() => null);
    if (!flyerId) {
      showFeedback('Deal', "This deal isn't available. It may have ended, or the connection dropped.");
      return;
    }
    setFlyerScreenCount((count) => count + 1);
    openFlyer(flyerId, link.productId);
  }, [openFlyer]);

  // An alert about several products: the watch list shows them together.
  const openWatchList = useCallback(() => {
    setListTab('watch');
    dispatch(navRef.current.stack.includes('list') ? { type: 'popTo', screen: 'list' } : { type: 'push', screen: 'list' });
  }, []);

  // An invitation: show it on top of the list it is about. Nothing changes until it is accepted.
  const openListInvite = useCallback((token: string) => {
    setInviteToken(token);
    setListTab('shopping');
    const { stack } = navRef.current;
    // Opened while signing in for something else: that is left behind.
    dispatch({ type: 'closeAuth' });
    dispatch(stack.includes('list') ? { type: 'popTo', screen: 'list' } : { type: 'push', screen: 'list' });
  }, []);

  // First launch: wait for the stored session check, then show the app. Everyone, signed in or
  // not, lands on Explore. Only a password-reset, shared-deal or invitation link starts somewhere else.
  useEffect(() => {
    if (ready || authStatus === 'loading') return;
    let active = true;
    (async () => {
      let link: AppLink | null = null;
      try {
        link = parseAppLink(await Linking.getInitialURL(), DEAL_HOSTS);
      } catch {
        // No initial URL.
      }
      const token = link?.kind === 'reset_password' ? link.token : null;
      if (token) {
        setResetToken(token);
        if (Platform.OS === 'web') window.history.replaceState(null, '', '/');
      }
      const city =
        authStatus === 'signedIn' && user ? await restoreCityForUser(user) : await loadSavedCity();
      const newHere = authStatus !== 'signedIn' && (await shouldShowTour());
      if (!active) return;
      setSavedCity(city);
      // A link was opened to see something: the tour waits for the next launch.
      if (newHere && !link) setTourOn(true);
      // Someone with an account knows the app, also after signing out.
      if (authStatus === 'signedIn') void markTourSeen();
      if (token) dispatch({ type: 'reset', screen: 'reset_password' });
      setReady(true);
      if (link?.kind === 'list_invite') openListInvite(link.token);
      else if (link && link.kind !== 'reset_password') void openDealLink(link);
    })();
    return () => {
      active = false;
    };
  }, [ready, authStatus, user, openDealLink, openListInvite]);

  // A reset, deal or invitation link opened while the app is already running.
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const link = parseAppLink(url, DEAL_HOSTS);
      if (!link) return;
      if (link.kind === 'list_invite') {
        openListInvite(link.token);
        return;
      }
      if (link.kind !== 'reset_password') {
        void openDealLink(link);
        return;
      }
      setResetToken(link.token);
      dispatch({ type: 'push', screen: 'reset_password' });
    });
    return () => sub.remove();
  }, [openDealLink, openListInvite]);

  // A tapped price alert opens the product, also when it is what started the app.
  useEffect(() => {
    if (!ready) return;
    return onPriceAlertOpened((target) => {
      if (target.kind === 'watchlist') openWatchList();
      else void openDealLink(target);
    });
  }, [ready, openDealLink, openWatchList]);

  // Something else opened over Explore, such as a link: the tour makes way, and is not counted as seen.
  if (tourOn && splashDone && screen !== 'explore') setTourOn(false);

  const endTour = () => {
    setTourOn(false);
    void markTourSeen();
  };

  // Each sign-in is a new session, and the phone's alerts belong to the session.
  const userId = user?.id;
  useEffect(() => {
    if (authStatus === 'signedIn' && userId) void syncPushDevice();
  }, [authStatus, userId]);

  // The account follows the city in use, also one picked before signing in: price alerts are for
  // that city. When it fails, the next launch tries again.
  const cityId = savedCity?.id;
  const accountCityId = user?.preferredCityId;
  useEffect(() => {
    if (authStatus !== 'signedIn' || !userId || !cityId || cityId === accountCityId) return;
    let active = true;
    authApi
      .setCity(cityId)
      .then(({ user: saved }) => {
        if (active) updateUser(saved);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [authStatus, userId, cityId, accountCityId, updateUser]);

  // Signed in (or registered): remember their city, then close the sign-in flow. That cuts the
  // stack back to the screen that opened it, so Back can never return to a login screen.
  const afterAuth = useCallback(
    async (signedIn: SessionUser) => {
      const city = (await restoreCityForUser(signedIn)) ?? savedCity;
      setSavedCity(city);
      setResetDone(false);
      dispatch({ type: 'closeAuth' });
    },
    [savedCity],
  );

  const push = (target: ScreenId) => dispatch({ type: 'push', screen: target });
  const replace = (target: ScreenId) => dispatch({ type: 'replace', screen: target });
  const tab = (target: ScreenId) => dispatch({ type: 'tab', screen: target });
  const back = () => dispatch({ type: 'pop' });
  const backTo = (target: ScreenId) => dispatch({ type: 'popTo', screen: target });

  /** The list from a button on another screen: Back returns there. */
  const openList = () => {
    setListTab('shopping');
    if (nav.stack.includes('list')) backTo('list');
    else push('list');
  };

  const openStore = (store: StoreRef) => {
    setSelectedStore(store);
    push('store');
  };

  /** The search page, ready to type in. From its results, this goes back to it. */
  const openSearch = (text: string) => {
    searchFocusRef.current = true;
    setSearchText(text);
    if (nav.stack.includes('search')) backTo('search');
    // Results opened from the watch list make way, as a new search has its own.
    else if (screen === 'search_results') replace('search');
    else push('search');
  };

  const openResults = (query: string, filters: DealFilters = NO_FILTERS) => {
    setSearchText(query);
    setResultFilters(filters);
    resultsSessionRef.current = null;
    push('search_results');
  };

  const openDeal = (productId: string, flyerId: string, preview?: DealOffer) => {
    setDealVisits((visits) => ({ ...visits, [nav.stack.length]: { productId, flyerId, preview } }));
    push('deal');
  };

  const replayTour = () => {
    dispatch({ type: 'reset', screen: 'explore', direction: 'tab' });
    setTourOn(true);
  };

  /** Back to the screen that opened a tab from its own content, else to Explore. */
  const leaveTab = () => (nav.stack.length > 1 ? back() : tab('explore'));

  const onTabPress = (pressed: TabKey) => {
    if (pressed === 'explore') {
      if (UNDER_EXPLORE.includes(screen)) backTo('explore');
      else if (screen !== 'explore') tab('explore');
    } else if (pressed !== screen) {
      tab(pressed);
    }
  };

  /** The name of the screen under this one, for its back link. */
  const previous = nav.stack[nav.stack.length - 2];
  const backLabel = previous ? BACK_LABELS[previous] : undefined;

  const renderActiveScreen = (screenToRender: ScreenId) => {
    switch (screenToRender) {
      case 'neighborhood':
        return (
          <NeighborhoodScreen
            onBack={back}
            backLabel={nav.stack.includes('account') ? 'Account & settings' : 'Back'}
            onExplore={(city) => {
              setSavedCity(city);
              back();
            }}
          />
        );

      case 'create_account':
        return (
          <CreateAccountScreen
            onBack={back}
            backLabel={backLabel}
            onSuccess={afterAuth}
            onNavigateToSignIn={() => replace('email_sign_in')}
          />
        );

      case 'sign_in_options':
        return (
          <SignInOptionsScreen
            onBack={() => dispatch({ type: 'closeAuth' })}
            backLabel={backLabel}
            onSuccess={afterAuth}
            onContinueWithEmail={() => push('email_sign_in')}
            onNotNow={() => dispatch({ type: 'closeAuth' })}
            onCreateAccount={() => push('create_account')}
          />
        );

      case 'email_sign_in':
        return (
          <EmailSignInScreen
            onBack={back}
            backLabel={backLabel}
            onSuccess={afterAuth}
            successNotice={resetDone ? 'Password updated. Sign in with your new password.' : null}
            onForgotPassword={() => push('forgot_password')}
            onUseAnotherMethod={() => backTo('sign_in_options')}
            onCreateAccount={() => replace('create_account')}
          />
        );

      case 'forgot_password':
        return <ForgotPasswordScreen onBack={back} onBackToSignIn={() => backTo('email_sign_in')} />;

      case 'reset_password':
        return (
          <ResetPasswordScreen
            token={resetToken ?? ''}
            onBack={() => backTo('email_sign_in')}
            onDone={() => {
              setResetToken(null);
              setResetDone(true);
              backTo('email_sign_in');
            }}
            onRequestNewLink={() => push('forgot_password')}
          />
        );

      case 'explore':
        return (
          <ExploreScreen
            cityName={locationName(savedCity)}
            onLocationPress={() => push('neighborhood')}
            onMapPress={() => {
              setMapStoreId(undefined);
              tab('map');
            }}
            onSearchPress={() => openSearch('')}
            onFlyerPress={openFlyer}
            onSeeAllFlyers={(category) => {
              setFlyersCategory(category);
              push('weekly_flyers');
            }}
          />
        );

      case 'search':
        return (
          <SearchScreen
            query={searchText}
            onQueryChange={setSearchText}
            takeFocus={() => {
              const focus = searchFocusRef.current;
              searchFocusRef.current = false;
              return focus;
            }}
            cityId={savedCity?.id}
            cityName={locationName(savedCity)}
            onBack={back}
            onLocationPress={() => push('neighborhood')}
            onSubmit={(query) => openResults(query)}
            onOpenDeal={openDeal}
            onOpenFlyer={openFlyer}
            onOpenStore={openStore}
            onEditFavorites={() => push('edit_favorites')}
            onAskAi={(query) => {
              // A new question, not the results left from an earlier visit.
              aiSessionRef.current = null;
              aiDraftRef.current = query;
              push('ai');
            }}
          />
        );

      case 'edit_favorites':
        return <EditFavoritesScreen onBack={back} />;

      case 'search_results':
        return (
          <SearchResultsScreen
            query={searchText}
            cityId={savedCity?.id}
            startFilters={resultFilters}
            loadSession={() => resultsSessionRef.current}
            saveSession={(session) => {
              resultsSessionRef.current = session;
            }}
            onBack={back}
            onEditQuery={openSearch}
            onOpenDeal={openDeal}
            onOpenFlyer={openFlyer}
          />
        );

      case 'deal': {
        const visit = dealVisits[nav.stack.length - 1];
        return visit ? (
          <DealScreen
            key={`${visit.flyerId}:${visit.productId}`}
            productId={visit.productId}
            flyerId={visit.flyerId}
            preview={visit.preview}
            cityId={savedCity?.id}
            onBack={back}
            onOpenFlyer={openFlyer}
            onOpenMap={(storeId) => {
              setMapStoreId(storeId);
              push('map');
            }}
          />
        ) : null;
      }

      case 'store_flyer': {
        const depth = nav.stack.length - 1;
        const visit = flyerVisits[depth];
        return (
          <StoreFlyerScreen
            key={flyerScreenCount}
            flyerId={visit?.flyerId}
            listIds={visit?.listIds}
            // Kept with the visit, so coming back from the map or the list finds the same flyer.
            onFlyerChange={(flyerId) =>
              setFlyerVisits((visits) => ({ ...visits, [depth]: { ...visits[depth], flyerId, productId: null } }))
            }
            focusProductId={visit?.productId ?? undefined}
            onOpenList={openList}
            onSearch={openSearch}
            // A new flyer screen, not a change within the one showing.
            onOpenFlyer={(flyerId, listIds) => {
              setFlyerScreenCount((count) => count + 1);
              openFlyer(flyerId, null, listIds);
            }}
            cityId={savedCity?.id}
            onOpenMap={(storeId) => {
              setMapStoreId(storeId);
              push('map');
            }}
            onBack={back}
          />
        );
      }

      case 'list':
        return (
          <ListScreen
            cityId={savedCity?.id}
            tab={listTab}
            onTabChange={setListTab}
            onSignIn={() => push('sign_in_options')}
            onOpenProduct={openFlyer}
            onOpenDeal={openDeal}
            onSeeDeals={openResults}
            onEditFavorites={() => push('edit_favorites')}
            onOpenStore={(merchantId, name) => {
              setSelectedStore({
                merchantId,
                title: name,
                subtitle: 'Pick products from a current flyer',
                initial: name.charAt(0).toUpperCase(),
                logoBg: colors.primary,
                logoColor: colors.textOnBrand,
              });
              push('store');
            }}
            onSearch={() => openSearch('')}
            onBrowse={() => tab('explore')}
            inviteToken={inviteToken}
            onInviteDone={() => setInviteToken(null)}
            onLearnSharing={() => {
              setHelpQuestion(SHARING_QUESTION);
              push('help');
            }}
          />
        );

      case 'store':
        return selectedStore ? (
          <StoreScreen
            store={selectedStore}
            onBack={back}
            onFlyerPress={(flyerId, listIds) => openFlyer(flyerId, null, listIds)}
          />
        ) : null;

      case 'weekly_flyers':
        return (
          <WeeklyFlyersScreen
            category={flyersCategory}
            onBack={back}
            onFlyerPress={(flyerId, listIds) => openFlyer(flyerId, null, listIds)}
          />
        );

      case 'map':
        return (
          <MapScreen
            initialStoreId={mapStoreId}
            onBack={leaveTab}
            cityId={savedCity?.id}
            cityName={locationName(savedCity)}
            onChangeCity={() => push('neighborhood')}
            onOpenFlyer={(flyerId) => openFlyer(flyerId)}
          />
        );

      case 'ai':
        return (
          <AiScreen
            onBack={() => (nav.stack[nav.stack.length - 2] === 'search' ? back() : tab('explore'))}
            backLabel={nav.stack[nav.stack.length - 2] === 'search' ? 'Search' : 'Home'}
            loadDraft={() => aiDraftRef.current}
            cityId={savedCity?.id}
            loadSession={() => aiSessionRef.current}
            saveSession={(session) => {
              aiSessionRef.current = session;
            }}
            onViewFlyer={openFlyer}
            onOpenList={openList}
            onOpenHistory={() => push('ai_history')}
          />
        );

      case 'ai_history':
        return (
          <SearchHistoryScreen
            onBack={() => backTo('ai')}
            onViewFlyer={openFlyer}
            onSearch={(query) => {
              aiSessionRef.current = newSearchSession(query);
              backTo('ai');
            }}
            onSignIn={() => push('sign_in_options')}
          />
        );

      case 'account':
        return (
          <AccountScreen
            cityName={locationName(savedCity)}
            onChangeCity={() => push('neighborhood')}
            onSignIn={() => push('sign_in_options')}
            onCreateAccount={() => push('create_account')}
            onTakeTour={replayTour}
            onHelp={() => {
              setHelpQuestion(undefined);
              push('help');
            }}
            onAbout={() => push('about')}
            onAppearance={() => push('appearance')}
            onDeleteAccount={() => push('delete_account')}
          />
        );

      case 'help':
        return <HelpScreen onBack={back} backLabel={backLabel} openQuestion={helpQuestion} onTakeTour={replayTour} />;

      case 'about':
        return <AboutScreen onBack={() => backTo('account')} />;

      case 'appearance':
        return <AppearanceScreen onBack={() => backTo('account')} />;

      case 'delete_account':
        return (
          <DeleteAccountScreen
            onBack={() => backTo('account')}
            onDeleted={() => {
              backTo('account');
              showFeedback('Account deleted', 'Your account and everything saved with it are gone.');
            }}
          />
        );

      default:
        return null;
    }
  };

  const touring = tourOn && splashDone && screen === 'explore';

  return (
    <SafeAreaProvider>
      <View style={styles.outerContainer}>
        <View style={styles.phoneContainer}>
          <TourTargetsProvider>
            {/* Out of a screen reader's reach while the tour is in front of it. */}
            <View style={styles.contentArea} aria-hidden={touring}>
              {ready ? (
                <TabBarHost activeTab={TAB_FOR_SCREEN[screen] ?? null} onTabPress={onTabPress}>
                  <SmoothScreenTransition screenKey={screen} direction={nav.direction}>
                    {renderActiveScreen(screen)}
                  </SmoothScreenTransition>
                </TabBarHost>
              ) : null}
            </View>
            {touring ? (
              <AppTour
                hasLocation={savedCity !== null}
                onFinish={endTour}
                onChooseLocation={() => {
                  endTour();
                  push('neighborhood');
                }}
              />
            ) : null}
          </TourTargetsProvider>
          {splashDone ? null : <AnimatedSplash ready={ready} onFinished={() => setSplashDone(true)} />}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const useStyles = createThemedStyles((colors) => ({
  outerContainer: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? colors.webBackdrop : colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  phoneContainer: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    backgroundColor: colors.background,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 8,
    overflow: 'hidden',
  },
  contentArea: {
    flex: 1,
    // Makes this its own stacking context. Without it the tab bar's zIndex competes with the
    // splash's directly, and the bar shows on top of the splash.
    zIndex: 0,
  },
}));
