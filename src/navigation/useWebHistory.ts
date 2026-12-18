import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { NavAction, NavState } from './navReducer';

/**
 * Keeps the browser's Back/Forward buttons in step with the in-app stack on web.
 *
 * Each screen pushed onto the stack adds one browser history entry tagged with its depth.
 * Pressing the browser Back button pops the app stack; when the app itself shrinks the stack
 * (for example after signing in) the extra entries are skipped with history.go().
 * The page URL never changes, so no screen state ends up in the address bar.
 */
export function useWebHistory(state: NavState, dispatch: (action: NavAction) => void, enabled: boolean) {
  const depth = useRef(0); // history entries we have pushed on top of the first one
  const fromBrowser = useRef(false); // the stack shrank because the browser went back
  const skipPop = useRef(0); // popstate events caused by our own history.go()

  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled) return;
    const target = state.stack.length - 1;
    if (target > depth.current) {
      for (let i = depth.current + 1; i <= target; i++) window.history.pushState({ swippe: i }, '');
      depth.current = target;
    } else if (target < depth.current) {
      const extra = depth.current - target;
      depth.current = target;
      if (fromBrowser.current) {
        fromBrowser.current = false;
      } else {
        skipPop.current += 1;
        window.history.go(-extra);
      }
    }
  }, [state.stack.length, enabled]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onPopState = (event: PopStateEvent) => {
      if (skipPop.current > 0) {
        skipPop.current -= 1;
        return;
      }
      const index = typeof event.state?.swippe === 'number' ? event.state.swippe : 0;
      const count = depth.current - index;
      if (count > 0) {
        fromBrowser.current = true;
        dispatch({ type: 'pop', count });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [dispatch]);
}
