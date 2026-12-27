import type { ListItem, ListProduct, ListTarget, NewListItem, ProductSource } from '../data/listData';

/**
 * The shopping list behind every screen. It changes at once when something is tapped and is
 * brought in line with the account afterwards. Signed out, it lives on the device only; the next
 * sign-in adds it to the account.
 *
 * Free of React and React Native: storage, the API and messages are passed in.
 */
type Marks = Pick<ListItem, 'productId' | 'quantity' | 'completed'>;
export type MergeItem =
  | (Marks & { source: ProductSource })
  | (Marks & { source: 'custom'; name: string; merchantId: string | null });

export interface ListRemote {
  list(): Promise<{ items: ListItem[] }>;
  put(productId: string, body: { quantity?: number; source?: ProductSource }): Promise<{ item: ListItem }>;
  putCustom(
    id: string,
    body: { name: string; merchantId: string | null; quantity?: number },
  ): Promise<{ item: ListItem }>;
  patch(productId: string, body: { quantity?: number; completed?: boolean }): Promise<{ item: ListItem }>;
  remove(productId: string): Promise<unknown>;
  merge(items: MergeItem[]): Promise<{ items: ListItem[] }>;
  preview(productIds: string[]): Promise<{ products: ListProduct[] }>;
}

export interface ListStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface ListState {
  items: readonly ListItem[];
  /** Names the shopper typed before, newest first. Kept on this device only, until sign-out. */
  typed: readonly string[];
  /** `error` only when there is nothing to show; `stale` when what is shown could not be renewed. */
  status: 'loading' | 'ready' | 'error';
  stale: boolean;
}

/** `undefined` until the stored session has been checked, `null` when signed out. */
type Owner = string | null | undefined;

const GUEST_KEY = 'swippe:list:guest';
const ACCOUNT_KEY = 'swippe:list:account';

const MAX_TYPED = 30;

interface Saved {
  userId: string | null;
  items: ListItem[];
  /** Missing in lists saved by older versions. */
  typed?: string[];
}

/** Each name once, whatever its capitals; the first one wins. */
function uniqueNames(names: readonly string[]): string[] {
  const byKey = new Map<string, string>();
  for (const name of names) if (!byKey.has(name.toLowerCase())) byKey.set(name.toLowerCase(), name);
  return [...byKey.values()].slice(0, MAX_TYPED);
}

const sameItems = (a: ReadonlyMap<string, ListItem>, b: ReadonlyMap<string, ListItem>) =>
  a.size === b.size && JSON.stringify([...a.values()]) === JSON.stringify([...b.values()]);

function toMergeItem({ productId, quantity, completed, source, name, merchantId }: ListItem): MergeItem {
  const marks = { productId, quantity, completed };
  return source === 'custom' ? { ...marks, source, name, merchantId } : { ...marks, source };
}

export function createShoppingListStore(
  remote: ListRemote,
  storage: ListStorage,
  onError: (err: unknown) => void,
  limits: { items: number; quantity: number },
  newId: () => string,
) {
  let owner: Owner;
  /** Changes with the owner, so that late answers for the previous one are dropped. */
  let epoch = 0;
  /** Counts local changes, to notice a list that was read before one of them. */
  let changes = 0;
  let loaded = false;
  let local = new Map<string, ListItem>();
  /** What the account is known to hold. */
  let confirmed = new Map<string, ListItem>();
  let typed: string[] = [];
  /** Cleared since the owner changed: names still being read from the device are not wanted. */
  let typedCleared = false;
  const syncing = new Set<string>();
  let state: ListState = { items: [], typed: [], status: 'loading', stale: false };
  const listeners = new Set<() => void>();
  let saving: Promise<unknown> = Promise.resolve();

  function emit(next: Partial<ListState> = {}) {
    state = { ...state, ...next, items: [...local.values()], typed };
    listeners.forEach((listener) => listener());
  }

  const enqueue = (work: () => Promise<void>) => {
    // One write at a time, so an older list can never land on top of a newer one.
    saving = saving.then(work).catch(() => undefined);
    return saving;
  };

  function save() {
    if (!loaded || owner === undefined) return;
    const saved: Saved = { userId: owner, items: [...local.values()], typed };
    void enqueue(() => storage.setItem(owner === null ? GUEST_KEY : ACCOUNT_KEY, JSON.stringify(saved)));
  }

  async function read(key: string): Promise<Saved | null> {
    try {
      await saving;
      const saved = JSON.parse((await storage.getItem(key)) ?? 'null') as Saved | null;
      return saved && Array.isArray(saved.items) ? saved : null;
    } catch {
      return null;
    }
  }

  /** Sends the difference between the screen and the account for one product until there is none. */
  async function sync(productId: string) {
    if (owner === null || owner === undefined || syncing.has(productId)) return;
    const startedIn = epoch;
    syncing.add(productId);
    try {
      for (;;) {
        const want = local.get(productId);
        const have = confirmed.get(productId);
        let item: ListItem | undefined;
        if (!want) {
          if (!have) break;
          await remote.remove(productId);
        } else if (!have) {
          // The quantity is left out when untouched: the product may already be on the account,
          // added from another phone.
          const quantity = want.quantity === 1 ? {} : { quantity: want.quantity };
          ({ item } =
            want.source === 'custom'
              ? await remote.putCustom(productId, { name: want.name, merchantId: want.merchantId, ...quantity })
              : await remote.put(productId, { source: want.source, ...quantity }));
        } else {
          const body = {
            ...(want.quantity === have.quantity ? {} : { quantity: want.quantity }),
            ...(want.completed === have.completed ? {} : { completed: want.completed }),
          };
          if (Object.keys(body).length === 0) break;
          ({ item } = await remote.patch(productId, body));
        }
        if (epoch !== startedIn) return;
        if (item) confirmed.set(productId, item);
        else confirmed.delete(productId);
        // Unless it was tapped again meanwhile, show what the server made of it.
        if (item && local.get(productId) === want) local.set(productId, item);
      }
    } catch (err) {
      if (epoch !== startedIn) return;
      if ((err as { code?: unknown }).code === 'ITEM_NOT_FOUND') {
        // Somebody else on a shared list, or another phone, has just removed it.
        confirmed.delete(productId);
        local.delete(productId);
        return;
      }
      const have = confirmed.get(productId);
      if (have) local.set(productId, have);
      else local.delete(productId);
      onError(err);
    } finally {
      if (epoch === startedIn) {
        syncing.delete(productId);
        changes += 1;
        save();
        emit();
      }
    }
  }

  function change(productId: string, item: ListItem | null) {
    changes += 1;
    if (item) local.set(productId, item);
    else local.delete(productId);
    save();
    emit();
    void sync(productId);
  }

  async function loadGuest(startedIn: number) {
    if (!loaded) {
      const saved = await read(GUEST_KEY);
      if (epoch !== startedIn) return;
      const added = [...local];
      local = new Map([...(saved?.items ?? []).map((i) => [i.productId, i] as const), ...added]);
      if (!typedCleared) typed = uniqueNames([...typed, ...(saved?.typed ?? [])]);
      loaded = true;
      save();
      emit({ status: 'ready' });
    }
    // Typed items have no product whose details could have changed.
    const ids = [...local.values()].filter((item) => item.source !== 'custom').map((item) => item.productId);
    if (ids.length === 0) return emit({ stale: false });
    try {
      const { products } = await remote.preview(ids);
      if (epoch !== startedIn) return;
      const found = new Map(products.map((p) => [p.productId, p]));
      for (const id of ids) {
        const item = local.get(id);
        if (item) local.set(id, { ...item, ...(found.get(id) ?? { offerStatus: 'ended' as const }) });
      }
      save();
      emit({ stale: false });
    } catch {
      if (epoch === startedIn) emit({ stale: true });
    }
  }

  async function loadAccount(userId: string, startedIn: number) {
    if (!loaded) {
      const saved = await read(ACCOUNT_KEY);
      if (epoch !== startedIn) return;
      if (saved?.userId === userId && !typedCleared) typed = uniqueNames([...typed, ...(saved.typed ?? [])]);
      if (saved?.userId === userId && saved.items.length > 0) {
        for (const item of saved.items) {
          confirmed.set(item.productId, item);
          if (!local.has(item.productId)) local.set(item.productId, item);
        }
        emit({ status: 'ready' });
      }
    }
    try {
      // Kept on the device until the account has them, so a failed merge is simply tried again.
      const onDevice = await read(GUEST_KEY);
      if (epoch !== startedIn) return;
      const guest = onDevice?.items ?? [];
      if (!typedCleared) typed = uniqueNames([...typed, ...(onDevice?.typed ?? [])]);
      for (;;) {
        const before = changes;
        const { items } = guest.length > 0
          ? await remote.merge(guest.map(toMergeItem))
          : await remote.list();
        if (epoch !== startedIn) return;
        if (guest.length > 0) await enqueue(() => storage.removeItem(GUEST_KEY));
        if (epoch !== startedIn) return;
        guest.length = 0;
        // Something was tapped while this was on its way, so it may already be out of date.
        if (changes !== before) continue;

        const next = new Map(items.map((i) => [i.productId, i] as const));
        confirmed = new Map(next);
        for (const id of syncing) {
          const item = local.get(id);
          if (item) next.set(id, item);
          else next.delete(id);
        }
        // A shared list is read every few seconds. Most answers bring nothing new.
        if (loaded && state.status === 'ready' && !state.stale && sameItems(next, local)) return;
        local = next;
        loaded = true;
        save();
        emit({ status: 'ready', stale: false });
        return;
      }
    } catch {
      if (epoch !== startedIn) return;
      emit(local.size > 0 || loaded ? { status: 'ready', stale: true } : { status: 'error' });
    }
  }

  async function refresh(): Promise<void> {
    if (owner === undefined) return;
    if (state.status === 'error') emit({ status: 'loading' });
    await (owner === null ? loadGuest(epoch) : loadAccount(owner, epoch));
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Switches to this account's list, or to the one on the device. */
    setOwner(next: string | null): Promise<void> {
      if (next === owner) return Promise.resolve();
      const leaving = owner;
      owner = next;
      epoch += 1;
      loaded = false;
      local = new Map();
      confirmed = new Map();
      typed = [];
      typedCleared = false;
      syncing.clear();
      // The next person on this phone must not find it.
      if (leaving || next === null) void enqueue(() => storage.removeItem(ACCOUNT_KEY));
      emit({ status: 'loading', stale: false });
      return refresh();
    },

    refresh,

    /** Returns false when the list is full. */
    add(product: NewListItem): boolean {
      if (local.has(product.productId)) return true;
      if (local.size >= limits.items) return false;
      change(product.productId, {
        city: null,
        currency: 'CAD',
        // The product was just on screen; the server corrects this if it has ended.
        offerStatus: 'current',
        quantity: 1,
        completed: false,
        ...product,
      });
      return true;
    },

    /** Adds something typed in, under a store or on the shopper's own list. Returns false when the list is full. */
    addCustom(name: string, target: ListTarget): boolean {
      if (local.size >= limits.items) return false;
      typed = uniqueNames([name, ...typed]);
      const productId = `custom_${newId()}`;
      change(productId, {
        productId,
        flyerId: null,
        merchantId: target.merchantId,
        merchantName: target.merchantName,
        city: null,
        name,
        brand: '',
        unit: null,
        imageUrl: '',
        priceCents: null,
        currency: 'CAD',
        offerStatus: 'current',
        quantity: 1,
        completed: false,
        source: 'custom',
      });
      return true;
    },

    /** Forgets the names typed before. The list itself stays as it is. */
    clearTyped(): Promise<unknown> {
      typed = [];
      typedCleared = true;
      save();
      emit();
      // Also where the list has not been read yet, or could not be: offline, or not merged so far.
      return enqueue(async () => {
        for (const key of [GUEST_KEY, ACCOUNT_KEY]) {
          const saved = JSON.parse((await storage.getItem(key)) ?? 'null') as Saved | null;
          if (saved?.typed?.length) await storage.setItem(key, JSON.stringify({ ...saved, typed }));
        }
      });
    },

    remove(productId: string) {
      if (local.has(productId)) change(productId, null);
    },

    setQuantity(productId: string, quantity: number) {
      const item = local.get(productId);
      const next = Math.min(limits.quantity, Math.max(1, Math.round(quantity)));
      if (item && item.quantity !== next) change(productId, { ...item, quantity: next });
    },

    setCompleted(productId: string, completed: boolean) {
      const item = local.get(productId);
      if (item && item.completed !== completed) change(productId, { ...item, completed });
    },
  };
}

export type ShoppingListStore = ReturnType<typeof createShoppingListStore>;
