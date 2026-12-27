import type { AlertTarget } from '../navigation/links';
import { showMessage } from './feedback';

export const HAS_ALERTS = false;

/** The web app has no push alerts. The bell still works: it is for the same account's phones. */
export async function enablePriceAlerts(): Promise<boolean> {
  showMessage('Price alerts', 'Alerts go to the Swippe app on your phone. Sign in there and turn a bell on to allow them.');
  return true;
}

export async function priceAlertsOn(): Promise<boolean> {
  return false;
}

export async function disablePriceAlerts(): Promise<boolean> {
  return true;
}

export async function syncPushDevice(): Promise<void> {}

export function onPriceAlertOpened(_open: (target: AlertTarget) => void): () => void {
  return () => undefined;
}
