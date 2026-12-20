import type { WatchItem } from '../data/listData';

/**
 * The watch list of someone without an account. It lives on the device only; the server is asked
 * for today's prices and stores nothing. The next sign-in moves it to the account.
 *
 * Free of React and React Native: storage and the API are passed in.
 */

/** What finds the product on later flyers. Made by the server and handed back to it as it was. */
export interface GuestWatch {
  productId: string;
  merchantId: string;
  matchKey: string;
  upc: string | null;
  name: string;
  unit: string | null;
  baselineCents: number;
  addedAt: string;
}

export interface GuestWatchRemote {
  start(productId: string): Promise<{ watch: GuestWatch; item: WatchItem }>;
  /** Each item's id is the product id its watch was started from. Closed stores are left out. */
  preview(watches: GuestWatch[]): Promise<{ items: WatchItem[] }>;
  merge(watches: GuestWatch[]): Promise<{ skipped: string[] }>;
}

export interface GuestWatchStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

interface Entry {
  watch: GuestWatch;
  /** As last seen, for when there is no connection. */
  item: WatchItem;
}

const GUEST_KEY = 'swippe:watch:guest';

/** The server's limit for an account. */
export const MAX_WATCHES = 100;

const withoutOffer = (item: WatchItem): WatchItem => ({
  ...item,
  flyerId: null,
  city: null,
  currentCents: null,
  changeCents: 0,
  status: 'unavailable',
  validTo: null,
});

export function createGuestWatchlist(remote: GuestWatchRemote, storage: GuestWatchStorage, limit = MAX_WATCHES) {
  let queue: Promise<unknown> = Promise.resolve();

  /** One at a time, so that no change is lost to another that started from the same list. */
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  }

  /** Throws when the device cannot be read: an empty list would then be saved over the real one. */
  async function load(): Promise<Entry[]> {
    const text = await storage.getItem(GUEST_KEY);
    try {
      const entries: unknown = JSON.parse(text ?? '[]');
      return Array.isArray(entries) ? entries.filter((e: Partial<Entry> | null) => e?.watch && e.item) : [];
    } catch {
      return [];
    }
  }

  const read = () => inTurn(load);

  const change = (apply: (entries: Entry[]) => Entry[]) =>
    inTurn(async () => {
      const next = apply(await load());
      await (next.length > 0 ? storage.setItem(GUEST_KEY, JSON.stringify(next)) : storage.removeItem(GUEST_KEY));
      return next;
    });

  const itemsOf = (entries: Entry[]) => entries.map((entry) => entry.item);

  return {
    /** The list as it was last seen, without asking the server. */
    async saved(): Promise<WatchItem[]> {
      return itemsOf(await read());
    },

    /** The list with today's prices. */
    async refresh(): Promise<WatchItem[]> {
      const asked = await read();
      if (asked.length === 0) return [];
      const { items } = await remote.preview(asked.map((entry) => entry.watch));
      const ids = new Set(asked.map((entry) => entry.watch.productId));
      const fresh = new Map(items.map((item) => [item.id, item]));
      return itemsOf(
        await change((entries) =>
          entries.map((entry) => {
            // Added while the answer was on its way.
            if (!ids.has(entry.watch.productId)) return entry;
            const item = fresh.get(entry.watch.productId);
            // Without a current offer the server no longer has an image.
            return {
              ...entry,
              item: item ? { ...item, imageUrl: item.imageUrl || entry.item.imageUrl } : withoutOffer(entry.item),
            };
          }),
        ),
      );
    },

    /** Null when the list is full. Watching a product again changes nothing. */
    async add(productId: string): Promise<WatchItem | null> {
      const entries = await read();
      const existing = entries.find((entry) => entry.item.productIds.includes(productId));
      if (existing) return existing.item;
      if (entries.length >= limit) return null;

      const started = await remote.start(productId);
      const same = ({ watch }: Entry) =>
        watch.productId === productId ||
        (watch.merchantId === started.watch.merchantId && watch.matchKey === started.watch.matchKey);
      const next = await change((now) => (now.some(same) || now.length >= limit ? now : [started, ...now]));
      return next.find(same)?.item ?? null;
    },

    async remove(id: string): Promise<void> {
      await change((entries) => entries.filter((entry) => entry.watch.productId !== id));
    },

    /**
     * Moves the list to the account that is signed in and says how many did not fit. It stays on
     * the device until the account has it, so a failed move is simply tried again.
     */
    async moveToAccount(): Promise<number> {
      const entries = await read();
      if (entries.length === 0) return 0;
      const { skipped } = await remote.merge(entries.map((entry) => entry.watch));
      const moved = new Set(entries.map((entry) => entry.watch.productId));
      await change((now) => now.filter((entry) => !moved.has(entry.watch.productId)));
      return skipped.length;
    },
  };
}
