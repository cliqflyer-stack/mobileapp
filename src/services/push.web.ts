import type { AppLink } from '../navigation/links';
import { showMessage } from './feedback';

/** The web app has no push alerts. The bell still works: it is for the same account's phones. */
export async function enablePriceAlerts(): Promise<boolean> {
  showMessage('Price alerts', 'Alerts go to the Swippe app on your phone. Sign in there and turn a bell on to allow them.');
  return true;
}

export async function syncPushDevice(): Promise<void> {}

export function onPriceAlertOpened(_open: (link: Extract<AppLink, { kind: 'flyer' }>) => void): () => void {
  return () => undefined;
}
