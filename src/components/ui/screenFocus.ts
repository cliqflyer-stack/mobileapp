import { createContext } from 'react';

/**
 * False for the frozen copy of the screen being left, which is still mounted during a transition
 * and must not change what is shared between screens, such as the tab bar.
 */
export const ScreenFocusContext = createContext(true);
