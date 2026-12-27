import { Platform, Share } from 'react-native';
import { ENV } from '../config/env';
import { flyerShareUrl, listInviteUrl, productShareUrl } from '../navigation/links';

interface SharedLink {
  url: string;
  title: string;
  /** What is being shared, as in "Deal link copied". */
  kind: 'Deal' | 'Flyer' | 'Invitation';
}

/** Opens the share menu with a link. Browsers without one get the link copied. */
async function shareLink({ url, title, kind }: SharedLink): Promise<void> {
  try {
    if (Platform.OS !== 'web') {
      // iOS gets the link alone: with a message too, "Copy" in the share menu copies only the
      // message. Android ignores `url`, so the link travels in the message there.
      await Share.share(Platform.OS === 'ios' ? { url } : { message: `${title}\n${url}` }, {
        dialogTitle: `Share ${kind}`,
      });
    } else if (typeof navigator.share === 'function') {
      await navigator.share({ title, url });
    } else {
      await navigator.clipboard.writeText(url);
      window.alert(`${kind} link copied`);
    }
  } catch (error) {
    // Closing the browser's share menu is not a failure.
    if ((error as { name?: string }).name === 'AbortError') return;
    if (Platform.OS === 'web') window.prompt(`Copy this ${kind.toLowerCase()} link`, url);
  }
}

export const shareDeal = (productId: string, title: string): Promise<void> =>
  shareLink({ url: productShareUrl(ENV.API_BASE_URL, productId), title, kind: 'Deal' });

export const shareFlyer = (flyerId: string, storeName: string): Promise<void> =>
  shareLink({ url: flyerShareUrl(ENV.API_BASE_URL, flyerId), title: `${storeName} flyer`, kind: 'Flyer' });

export const shareListInvite = (token: string): Promise<void> =>
  shareLink({
    url: listInviteUrl(ENV.API_BASE_URL, token),
    title: 'Shop from one list with me on Swippe',
    kind: 'Invitation',
  });
