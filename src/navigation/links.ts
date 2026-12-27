/**
 * Parsing and building of the links that open the app. Kept free of React Native imports.
 *
 * - swippe://reset-password?token=…            password reset email
 * - swippe://flyer/<flyerId>?product=<id>      "Open in Swippe" on a shared deal page
 * - https://<api host>/p/<productId>           the shared deal link itself (universal/app link)
 * - https://<api host>/f/<flyerId>             the shared flyer link, likewise
 * - swippe://list-invite/<token>               "Open in Swippe" on an invitation to a shared list
 * - https://<api host>/l/<token>               the invitation link itself
 */
const RESET_TOKEN_RE = /^[A-Za-z0-9_-]{20,200}$/;
/** 32 random bytes as base64url, the way the API makes them. */
const INVITE_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;
/** exp/exps are Expo's development schemes. Other schemes (sign-in redirects) are not ours. */
const APP_PROTOCOLS = ['swippe:', 'exp:', 'exps:'];

export type AppLink =
  | { kind: 'reset_password'; token: string }
  /** From our own scheme, where the deal page already knows the flyer, or a shared flyer link. */
  | { kind: 'flyer'; flyerId: string; productId: string | null }
  /** From a shared https link, which carries only the product. */
  | { kind: 'product'; productId: string }
  /** An invitation to combine shopping lists. Nothing happens until the shopper accepts it. */
  | { kind: 'list_invite'; token: string };

/** `dealHosts` are the hosts whose /p/, /f/ and /l/ links are ours. */
export function parseAppLink(url: string | null, dealHosts: readonly string[]): AppLink | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const isWeb = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  if (!isWeb && !APP_PROTOCOLS.includes(parsed.protocol)) return null;

  // swippe://reset-password puts its first segment in the host; web addresses do not.
  // Expo's development links put the app's path after "/--/".
  const marker = parsed.pathname.indexOf('/--/');
  const path = marker >= 0 ? parsed.pathname.slice(marker + 4) : parsed.pathname;
  const host = isWeb || marker >= 0 ? '' : parsed.hostname;
  const [first, second, ...rest] = `${host}/${path}`.split('/').filter(Boolean);
  if (rest.length > 0) return null;

  if (first === 'reset-password' && !second) {
    const token = parsed.searchParams.get('token');
    return token && RESET_TOKEN_RE.test(token) ? { kind: 'reset_password', token } : null;
  }
  if (!second || !ID_RE.test(second)) return null;
  if (first === 'p' && isWeb && dealHosts.includes(parsed.host)) {
    return { kind: 'product', productId: second };
  }
  if (first === 'f' && isWeb && dealHosts.includes(parsed.host)) {
    return { kind: 'flyer', flyerId: second, productId: null };
  }
  if ((first === 'l' && isWeb && dealHosts.includes(parsed.host)) || (first === 'list-invite' && !isWeb)) {
    return INVITE_TOKEN_RE.test(second) ? { kind: 'list_invite', token: second } : null;
  }
  if (first === 'flyer' && !isWeb) {
    const product = parsed.searchParams.get('product');
    return { kind: 'flyer', flyerId: second, productId: product && ID_RE.test(product) ? product : null };
  }
  return null;
}

/** What a price alert is about: one product, or several, which the watch list shows together. */
export type AlertTarget = Extract<AppLink, { kind: 'flyer' }> | { kind: 'watchlist' };

/** Where a tapped price alert leads. Its data comes from outside the app, so it is checked like a link. */
export function parseAlertData(data: unknown): AlertTarget | null {
  const { flyerId, productId, view } = (data ?? {}) as Record<string, unknown>;
  if (view === 'watchlist') return { kind: 'watchlist' };
  if (typeof flyerId !== 'string' || !ID_RE.test(flyerId)) return null;
  return {
    kind: 'flyer',
    flyerId,
    productId: typeof productId === 'string' && ID_RE.test(productId) ? productId : null,
  };
}

/** Only web addresses are opened from product data. */
export function isWebUrl(value: string | null | undefined): value is string {
  return Boolean(value && /^https?:\/\/[^/\s]/i.test(value));
}

/** The link "Share Deal" sends: a web page that opens the app on this product when installed. */
export function productShareUrl(apiBaseUrl: string, productId: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}/p/${encodeURIComponent(productId)}`;
}

/** The link "Share this flyer" sends: a web page that opens the app on the flyer when installed. */
export function flyerShareUrl(apiBaseUrl: string, flyerId: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}/f/${encodeURIComponent(flyerId)}`;
}

/** The link "Send invitation link" sends. Whoever opens it first can join the list. */
export function listInviteUrl(apiBaseUrl: string, token: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}/l/${encodeURIComponent(token)}`;
}
