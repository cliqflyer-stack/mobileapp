import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { createThemedStyles } from '../../theme';
import { FloatingTabBar, TabKey } from './FloatingTabBar';

interface TabBarOptions {
  /** Slide the bar out of the way, for example while a product sheet is open. */
  hidden?: boolean;
  /** Runs when the tab that is already selected is tapped, instead of navigating. */
  onReselect?: () => void;
}

/**
 * False for the frozen copy of the screen being left, which is still mounted during a transition
 * and must not change the bar.
 */
export const ScreenFocusContext = createContext(true);

const TabBarOptionsContext = createContext<(options: TabBarOptions | null) => void>(() => {});

/** Lets the screen on show adjust the shared tab bar for as long as it is mounted. */
export function useTabBarOptions({ hidden = false, onReselect }: TabBarOptions) {
  const focused = useContext(ScreenFocusContext);
  const setOptions = useContext(TabBarOptionsContext);
  const reselect = useRef(onReselect);
  const canReselect = Boolean(onReselect);

  useLayoutEffect(() => {
    reselect.current = onReselect;
  });

  useLayoutEffect(() => {
    if (!focused) return;
    setOptions({ hidden, onReselect: canReselect ? () => reselect.current?.() : undefined });
    return () => setOptions(null);
  }, [focused, hidden, canReselect, setOptions]);
}

interface TabBarHostProps {
  /** The selected tab, or null on screens that have no tab bar. */
  activeTab: TabKey | null;
  onTabPress: (tab: TabKey) => void;
  children: React.ReactNode;
}

/**
 * One tab bar mounted above every screen, so it stays put while screens change and its selection
 * can slide from tab to tab.
 */
export const TabBarHost: React.FC<TabBarHostProps> = ({ activeTab, onTabPress, children }) => {
  const styles = useStyles();
  const [options, setOptions] = useState<TabBarOptions | null>(null);
  // Remembered so the selection does not jump while the bar is leaving the screen.
  const [lastTab, setLastTab] = useState<TabKey>(activeTab ?? 'explore');
  if (activeTab && activeTab !== lastTab) setLastTab(activeTab);
  // What Android blurs behind the bar. The bar itself has to stay outside it.
  const blurTarget = useRef<React.ComponentRef<typeof View>>(null);

  return (
    <TabBarOptionsContext.Provider value={setOptions}>
      <View style={styles.fill}>
        <BlurTargetView ref={blurTarget} style={styles.content}>
          {children}
        </BlurTargetView>
        <FloatingTabBar
          activeTab={activeTab ?? lastTab}
          hidden={!activeTab || Boolean(options?.hidden)}
          blurTarget={blurTarget}
          onTabPress={(tab) => {
            if (tab === activeTab && options?.onReselect) options.onReselect();
            else onTabPress(tab);
          }}
        />
      </View>
    </TabBarOptionsContext.Provider>
  );
};

const useStyles = createThemedStyles((colors) => ({
  fill: {
    flex: 1,
  },
  content: {
    flex: 1,
    backgroundColor: colors.background,
  },
}));
