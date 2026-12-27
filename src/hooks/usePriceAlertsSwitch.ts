import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { disablePriceAlerts, enablePriceAlerts, HAS_ALERTS, priceAlertsOn } from '../services/push';

/** Price drop alerts on this phone, switched on or off as a whole. The bells pick the products. */
export function usePriceAlertsSwitch(signedIn: boolean) {
  const available = HAS_ALERTS && signedIn;
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!available) return;
    let active = true;
    const read = () =>
      void priceAlertsOn().then((value) => {
        if (active) setOn(value);
      });
    read();
    // Notifications may have been allowed or blocked in the phone's settings meanwhile.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [available]);

  const toggle = useCallback(async () => {
    setBusy(true);
    if (on) await disablePriceAlerts();
    else await enablePriceAlerts();
    setOn(await priceAlertsOn());
    setBusy(false);
  }, [on]);

  return { available, on, busy, toggle };
}
