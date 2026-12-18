import type { ScreenId } from '../components/ui/ScreenSwitcher';
import type { TransitionDirection } from '../components/ui/SmoothScreenTransition';

/**
 * Pure navigation state for the app shell.
 *
 * The stack is the single source of truth for "where Back goes". Screens in the sign-in flow
 * sit on top of whatever screen opened them, and closing the flow cuts the stack back to that
 * screen, so a signed-in person can never navigate Back into a login screen.
 */

export const HOME: ScreenId = 'explore';

export const MAIN_TABS: readonly ScreenId[] = ['explore', 'map', 'list', 'ai', 'account'];

export const AUTH_SCREENS: readonly ScreenId[] = [
  'create_account',
  'sign_in_options',
  'email_sign_in',
  'forgot_password',
  'reset_password',
];

export interface NavState {
  /** Never empty. The last entry is the visible screen. */
  stack: ScreenId[];
  direction: TransitionDirection;
}

export type NavAction =
  /** Open a screen on top of the current one. */
  | { type: 'push'; screen: ScreenId }
  /** Swap the current screen for a sibling (tab switch, or one sign-in screen for another). */
  | { type: 'tab'; screen: ScreenId }
  | { type: 'replace'; screen: ScreenId }
  /** Go back to `screen` if it is in the stack, else swap the current screen for it. */
  | { type: 'popTo'; screen: ScreenId }
  /** Go back `count` screens, never past the first one. */
  | { type: 'pop'; count?: number }
  /** Throw the history away and start again from `screen`. */
  | { type: 'reset'; screen: ScreenId; direction?: TransitionDirection }
  /** Leave the sign-in flow (signed in, or cancelled) and land on the screen that opened it. */
  | { type: 'closeAuth' };

export const initialNavState = (screen: ScreenId = HOME): NavState => ({
  stack: [screen],
  direction: 'none',
});

export const currentScreen = (state: NavState): ScreenId => state.stack[state.stack.length - 1];

const isAuth = (screen: ScreenId) => AUTH_SCREENS.includes(screen);

export function navReducer(state: NavState, action: NavAction): NavState {
  const top = currentScreen(state);

  switch (action.type) {
    case 'push':
      if (top === action.screen) return state;
      return { stack: [...state.stack, action.screen], direction: 'forward' };

    case 'tab': {
      if (top === action.screen) return state;
      // A tab already behind us is returned to, not stacked a second time.
      const index = state.stack.lastIndexOf(action.screen);
      const stack =
        index === -1 ? [...state.stack.slice(0, -1), action.screen] : state.stack.slice(0, index + 1);
      return { stack, direction: 'tab' };
    }

    case 'replace':
      if (top === action.screen) return state;
      return { stack: [...state.stack.slice(0, -1), action.screen], direction: 'forward' };

    case 'popTo': {
      if (top === action.screen) return state;
      const index = state.stack.lastIndexOf(action.screen);
      const stack =
        index === -1 ? [...state.stack.slice(0, -1), action.screen] : state.stack.slice(0, index + 1);
      return { stack, direction: 'back' };
    }

    case 'pop': {
      const keep = Math.max(1, state.stack.length - (action.count ?? 1));
      if (keep === state.stack.length) return state;
      return { stack: state.stack.slice(0, keep), direction: 'back' };
    }

    case 'reset':
      return { stack: [action.screen], direction: action.direction ?? 'none' };

    case 'closeAuth': {
      // Nothing to close: the flow is already gone (for example a late sign-in callback).
      const start = state.stack.findIndex(isAuth);
      if (start === -1) return state;
      // start === 0 means the flow was the whole history (a reset-link launch): go home.
      return start === 0
        ? { stack: [HOME], direction: 'back' }
        : { stack: state.stack.slice(0, start), direction: 'back' };
    }
  }
}

/**
 * What the system Back button should do now, or null when Back should leave the app.
 * Main tabs other than Home step back to Home first, so Home is the only place that exits.
 */
export function backAction(state: NavState): NavAction | null {
  if (state.stack.length > 1) return { type: 'pop' };
  const top = currentScreen(state);
  if (top === HOME) return null;
  return { type: 'reset', screen: HOME, direction: MAIN_TABS.includes(top) ? 'tab' : 'back' };
}
