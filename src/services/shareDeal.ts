import { Platform, Share } from 'react-native';
import { ENV } from '../config/env';
import { productShareUrl } from '../navigation/links';

/** Opens the share menu with the product's link. Browsers without one get the link copied. */
export async function shareDeal(productId: string, title: string): Promise<void> {
  const url = productShareUrl(ENV.API_BASE_URL, productId);
  try {
    if (Platform.OS !== 'web') {
      // iOS gets the link alone: with a message too, "Copy" in the share menu copies only the
      // message. Android ignores `url`, so the link travels in the message there.
      await Share.share(Platform.OS === 'ios' ? { url } : { message: `${title}\n${url}` }, {
        dialogTitle: 'Share Deal',
      });
    } else if (typeof navigator.share === 'function') {
      await navigator.share({ title, url });
    } else {
      await navigator.clipboard.writeText(url);
      window.alert('Deal link copied');
    }
  } catch (error) {
    // Closing the browser's share menu is not a failure.
    if ((error as { name?: string }).name === 'AbortError') return;
    if (Platform.OS === 'web') window.prompt('Copy this deal link', url);
  }
}
