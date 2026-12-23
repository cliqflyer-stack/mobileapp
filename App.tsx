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
  SearchResultsScreen,
  DealScreen,
} from './src/screens';
import { SmoothScreenTransition, TabBarHost, TabKey } from './src/components/ui';
import type { ListTab } from './src/components/list/ListTabs';
import { newSearchSession, type AiSession } from './src/screens/AiScreen';
import type { ResultsSession } from './src/screens/SearchResultsScreen';
import type { DealOffer } from './src/data/dealData';
import { AnimatedSplash } from './src/components/splash/AnimatedSplash';
import { backAction, currentScreen, initialNavState, navReducer } from './src/navigation/navReducer';
import { useWebHistory } from './src/navigation/useWebHistory';
import { createThemedStyles, ThemeProvider, useTheme } from './src/theme';
import type { StoreRef } from './src/services/searchApi';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ShoppingListProvider } from './src/context/ShoppingListContext';
import { FavoriteStoresProvider } from './src/context/FavoriteStoresContext';
import { SearchHistoryProvider } from './src/context/SearchHistoryContext';
import { WatchlistProvider } from './src/context/WatchlistContext';
import { onPriceAlertOpened, syncPushDevice } from './src/services/push';
import { City, loadSavedCity, restoreCityForUser } from './src/services/location';
import { SessionUser } from './src/services/session';
import type { ScreenId } from './src/components/ui/ScreenSwitcher';
import { AppLink, parseAppLink } from './src/navigation/links';
import { Category, getProductFlyerId } from './src/services/api';
import { ENV } from './src/config/env';

type DealLink = Exclude<AppLink, { kind: 'reset_password' }>;

/** Hosts whose /p/ links open a deal: production, and whatever API this build talks to. */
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
  'search_results',
  'deal',
];

interface FlyerVisit {
  flyerId: string;
  /** The product to zoom to and open once the flyer has loaded. */
  productId: string | null;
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
            <FavoriteStoresProvider>
              <SearchHistoryProvider>
                <AppShell />
              </SearchHistoryProvider>
            </FavoriteStoresProvider>
          </WatchlistProvider>
        </ShoppingListProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function AppShell() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { status: authStatus, user } = useAuth();
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [savedCity, setSavedCity] = useState<City | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [nav, dispatch] = useReducer(navReducer, undefined, () => initialNavState());
  // The flyer shown at each depth of the stack: the list can open one flyer on top of another.
  const [flyerVisits, setFlyerVisits] = useState<Readonly<Record<number, FlyerVisit>>>({});
  const [listTab, setListTab] = useState<ListTab>('shopping');
  /** The Watch list was opened by the bell of the screen under it. */
  const [fromBell, setFromBell] = useState(false);
  // The deal shown at each depth of the stack.
  const [dealVisits, setDealVisits] = useState<Readonly<Record<number, DealVisit>>>({});
  // The deal results, kept while something is open on top of them, so Back finds the list as it was.
  const resultsSessionRef = useRef<ResultsSession | null>(null);
  // Set on the way to the search page when its field should be ready to type in.
  const searchFocusRef = useRef(false);
  // The words in the search field, kept here so they survive a visit to a result.
  const [searchText, setSearchText] = useState('');
  // The store the map was opened for, from a deal.
  const [mapStoreId, setMapStoreId] = useState<string | undefined>(undefined);
  // The franchise or store being looked at, set when arriving from a search result.
  const [selectedStore, setSelectedStore] = useState<StoreRef | null>(null);
  // The category "See all" was tapped in, null for every store.
  const [flyersCategory, setFlyersCategory] = useState<Category | null>(null);
  // Bumped for each deal link, so opening the same link again shows its product again.
  const [dealLinkCount, setDealLinkCount] = useState(0);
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

  const openFlyer = useCallback((flyerId: string, productId?: string | null) => {
    const { stack } = navRef.current;
    // A flyer opened from a link while one is showing takes its place.
    const depth = currentScreen(navRef.current) === 'store_flyer' ? stack.length - 1 : stack.length;
    setFlyerVisits((visits) => ({ ...visits, [depth]: { flyerId, productId: productId ?? null } }));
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
    setDealLinkCount((count) => count + 1);
    openFlyer(flyerId, link.productId);
  }, [openFlyer]);

  // First launch: wait for the stored session check, then show the app. Everyone, signed in or
  // not, lands on Explore. Only a password-reset or shared-deal link starts somewhere else.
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
      if (!active) return;
      setSavedCity(city);
      if (token) dispatch({ type: 'reset', screen: 'reset_password' });
      setReady(true);
      if (link && link.kind !== 'reset_password') void openDealLink(link);
    })();
    return () => {
      active = false;
    };
  }, [ready, authStatus, user, openDealLink]);

  // A reset or deal link opened while the app is already running.
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const link = parseAppLink(url, DEAL_HOSTS);
      if (!link) return;
      if (link.kind !== 'reset_password') {
        void openDealLink(link);
        return;
      }
      setResetToken(link.token);
      dispatch({ type: 'push', screen: 'reset_password' });
    });
    return () => sub.remove();
  }, [openDealLink]);

  // A tapped price alert opens the product, also when it is what started the app.
  useEffect(() => {
    if (!ready) return;
    return onPriceAlertOpened((link) => void openDealLink(link));
  }, [ready, openDealLink]);

  // Each sign-in is a new session, and the phone's alerts belong to the session.
  const userId = user?.id;
  useEffect(() => {
    if (authStatus === 'signedIn' && userId) void syncPushDevice();
  }, [authStatus, userId]);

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
    setFromBell(false);
    setListTab('shopping');
    if (nav.stack.includes('list')) backTo('list');
    else push('list');
  };

  /** The bell on another screen: the Watch list, where price drops show. Back returns there. */
  const openPriceDrops = () => {
    setListTab('watch');
    setFromBell(true);
    push('list');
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
    else push('search');
  };

  const openResults = (query: string) => {
    setSearchText(query);
    resultsSessionRef.current = null;
    push('search_results');
  };

  const openDeal = (productId: string, flyerId: string, preview?: DealOffer) => {
    setDealVisits((visits) => ({ ...visits, [nav.stack.length]: { productId, flyerId, preview } }));
    push('deal');
  };

  /** Back to the screen that opened a tab from its own content, else to Explore. */
  const leaveTab = () => (nav.stack.length > 1 ? back() : tab('explore'));

  const onTabPress = (pressed: TabKey) => {
    // The bell only borrowed the List tab: next time it opens on the shopping list again.
    if (fromBell && screen !== 'list') setListTab('shopping');
    setFromBell(false);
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
            cityName={savedCity?.name}
            onLocationPress={() => push('neighborhood')}
            onNotificationsPress={openPriceDrops}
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
            onDealPress={(dealTitle) => showFeedback('Deal', `Viewing details for ${dealTitle}`)}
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
            cityName={savedCity?.name}
            onBack={back}
            onLocationPress={() => push('neighborhood')}
            onSubmit={openResults}
            onOpenDeal={openDeal}
            onOpenFlyer={openFlyer}
            onOpenStore={openStore}
            onAskAi={(query) => {
              // A new question, not the results left from an earlier visit.
              aiSessionRef.current = null;
              aiDraftRef.current = query;
              push('ai');
            }}
          />
        );

      case 'search_results':
        return (
          <SearchResultsScreen
            query={searchText}
            cityId={savedCity?.id}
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
            key={dealLinkCount}
            flyerId={visit?.flyerId}
            focusProductId={visit?.productId ?? undefined}
            onOpenList={openList}
            onSearch={() => openSearch('')}
            onBack={back}
          />
        );
      }

      case 'list':
        return (
          <ListScreen
            tab={listTab}
            onTabChange={(next) => {
              setFromBell(false);
              setListTab(next);
            }}
            onLeaveWatchList={fromBell && nav.stack.length > 1 ? back : undefined}
            onSignIn={() => push('sign_in_options')}
            onOpenProduct={openFlyer}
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
          />
        );

      case 'store':
        return selectedStore ? (
          <StoreScreen
            store={selectedStore}
            onBack={back}
            onFlyerPress={(flyerId) => openFlyer(flyerId)}
          />
        ) : null;

      case 'weekly_flyers':
        return (
          <WeeklyFlyersScreen
            category={flyersCategory}
            onBack={back}
            onFlyerPress={(flyerId) => openFlyer(flyerId)}
          />
        );

      case 'map':
        return (
          <MapScreen
            initialStoreId={mapStoreId}
            onBack={leaveTab}
            cityId={savedCity?.id}
            cityName={savedCity?.name}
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
            cityName={savedCity?.name}
            onChangeCity={() => push('neighborhood')}
            onBell={openPriceDrops}
            onSignIn={() => push('sign_in_options')}
            onCreateAccount={() => push('create_account')}
            onHelp={() => push('help')}
            onAbout={() => push('about')}
            onAppearance={() => push('appearance')}
            onDeleteAccount={() => push('delete_account')}
          />
        );

      case 'help':
        return <HelpScreen onBack={() => backTo('account')} />;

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

  return (
    <SafeAreaProvider>
      <View style={styles.outerContainer}>
        <View style={styles.phoneContainer}>
          <View style={styles.contentArea}>
            {ready ? (
              <TabBarHost activeTab={TAB_FOR_SCREEN[screen] ?? null} onTabPress={onTabPress}>
                <SmoothScreenTransition screenKey={screen} direction={nav.direction}>
                  {renderActiveScreen(screen)}
                </SmoothScreenTransition>
              </TabBarHost>
            ) : null}
          </View>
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
