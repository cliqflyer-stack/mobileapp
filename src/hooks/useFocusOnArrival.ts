import { RefObject, useContext, useEffect, useRef } from 'react';
import { Platform, TextInput } from 'react-native';
import { ScreenFocusContext } from '../components/ui/TabBarHost';

/** Long enough to slide in: Android opens no keyboard for a field that is still on its way. */
const ARRIVAL_MS = 350;

/**
 * Puts the cursor in a screen's first field, keyboard open, when the screen is opened. `wanted` is
 * asked once, for screens that are sometimes opened to be read.
 */
export function useFocusOnArrival(
  field: RefObject<React.ComponentRef<typeof TextInput> | null>,
  wanted: () => boolean = () => true,
): void {
  // False in the frozen copy of a screen being left, which must not take the keyboard with it.
  const onShow = useContext(ScreenFocusContext);
  const ask = useRef(wanted);
  const answer = useRef<boolean | null>(null);

  useEffect(() => {
    if (!onShow) return;
    if (answer.current === null) answer.current = ask.current();
    if (!answer.current) return;
    // A phone's browser only opens its keyboard straight after the tap, so the web cannot wait.
    if (Platform.OS === 'web') {
      field.current?.focus();
      return;
    }
    const timer = setTimeout(() => field.current?.focus(), ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [onShow, field]);
}
