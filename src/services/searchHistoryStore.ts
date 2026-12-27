import type { ListProduct } from '../data/listData';
import type { HistorySearch, NewHistorySearch } from '../data/searchHistoryData';

/**
 * The SwippeAI search history behind every screen. A search shows up at once and is sent to the
 * account afterwards, again later if that fails. Signed out, the history lives on the device only;
 * the next sign-in adds it to the account.
 *
 * Free of React and React Native: storage, the API and messages are passed in.
 */
export interface HistoryRemote {
  list(): Promise<{ searches: HistorySearch[] }>;
  save(searches: NewHistorySearch[]): Promise<unknown>;
  remove(id: string): Promise<unknown>;
  clear(): Promise<unknown>;
  /** Current details of products, for a history kept on the device. Unknown ids are left out. */
  preview(productIds: string[]): Promise<{ products: ListProduct[] }>;
}

export interface HistoryStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface HistoryState {
  /** Newest first. */
  searches: readonly HistorySearch[];
  /** `error` only when there is nothing to show; `stale` when what is shown could not be renewed. */
  status: 'loading' | 'ready' | 'error';
  stale: boolean;
}

const GUEST_KEY = 'swippe:ai-history:guest';
const ACCOUNT_KEY = 'swippe:ai-history:account';

interface Saved {
  userId: string | null;
  searches: HistorySearch[];
  /** Ids the account does not have yet. */
  unsent: string[];
}

const keyOf = (query: string) => query.trim().toLowerCase().replace(/\s+/g, ' ');

export function createSearchHistoryStore(
  remote: HistoryRemote,
  storage: HistoryStorage,
  onError: (err: unknown) => void,
  limits: { searches: number; previewIds: number },
) {
  /** `undefined` until the stored session has been checked, `null` when signed out. */
  let owner: string | null | undefined;
  /** Changes with the owner, so that late answers for the previous one are dropped. */
  let epoch = 0;
  let loaded = false;
  let local: HistorySearch[] = [];
  const unsent = new Set<string>();
  /** Removed here, but maybe still in an answer that is on its way. */
  const removing = new Set<string>();
  let clearing = 0;
  let state: HistoryState = { searches: [], status: 'loading', stale: false };
  const listeners = new Set<() => void>();
  let saving: Promise<unknown> = Promise.resolve();
  /** Requests go out one at a time, in the order things happened. */
  let requests: Promise<unknown> = Promise.resolve();

  function emit(next: Partial<HistoryState> = {}) {
    state = { ...state, ...next, searches: local };
    listeners.forEach((listener) => listener());
  }

  /** Newest first, the same words once, and no more than the account keeps. */
  function tidy(searches: HistorySearch[]): HistorySearch[] {
    const seen = new Set<string>();
    return [...searches]
      .sort((a, b) => Date.parse(b.searchedAt) - Date.parse(a.searchedAt))
      .filter(({ id, query }) => {
        const key = keyOf(query);
        if (seen.has(key) || seen.has(id)) return false;
        seen.add(key).add(id);
        return true;
      })
      .slice(0, limits.searches);
  }

  const write = (work: () => Promise<void>) => {
    saving = saving.then(work).catch(() => undefined);
    return saving;
  };

  function save() {
    if (!loaded || owner === undefined) return;
    const key = owner === null ? GUEST_KEY : ACCOUNT_KEY;
    const saved: Saved = { userId: owner, searches: local, unsent: [...unsent] };
    void write(() => storage.setItem(key, JSON.stringify(saved)));
  }

  async function read(key: string): Promise<Saved | null> {
    try {
      await saving;
      const saved = JSON.parse((await storage.getItem(key)) ?? 'null') as Saved | null;
      return saved && Array.isArray(saved.searches) ? saved : null;
    } catch {
      return null;
    }
  }

  /** Runs after the requests before it, unless somebody else has signed in by then. */
  function request(work: (isCurrent: () => boolean) => Promise<void>): Promise<unknown> {
    const startedIn = epoch;
    const isCurrent = () => epoch === startedIn;
    requests = requests.then(() => (isCurrent() ? work(isCurrent) : undefined)).catch(() => undefined);
    return requests;
  }

  /** Reads what is stored on the device, once per owner. A guest's searches join the account here. */
  async function restore(isCurrent: () => boolean) {
    if (loaded) return;
    const saved = await read(owner === null ? GUEST_KEY : ACCOUNT_KEY);
    const guest = owner === null ? null : await read(GUEST_KEY);
    if (!isCurrent()) return;
    const mine = saved && saved.userId === owner ? saved : null;
    for (const id of mine?.unsent ?? []) unsent.add(id);
    for (const { id } of guest?.searches ?? []) unsent.add(id);
    local = tidy([...local, ...(mine?.searches ?? []), ...(guest?.searches ?? [])]);
    loaded = true;
    save();
    if (guest) void write(() => storage.removeItem(GUEST_KEY));
    // An account with nothing here may still have searches from another phone.
    emit(owner === null || local.length > 0 ? { status: 'ready' } : {});
  }

  /** Sends what the account does not have yet. Throws when that fails; it stays marked as unsent. */
  async function send(isCurrent: () => boolean) {
    // A search made after "Clear" must not reach the account before the clearing does. Its own
    // request comes later and sends it.
    if (clearing > 0) return;
    const batch = local.filter((search) => unsent.has(search.id));
    if (batch.length > 0) {
      await remote.save(
        batch.map(({ id, query, searchedAt, products }) => ({
          id,
          query,
          searchedAt,
          productIds: products.map((p) => p.productId),
        })),
      );
      if (!isCurrent()) return;
    }
    for (const { id } of batch) unsent.delete(id);
    // Marks of searches that were replaced or removed before they were sent.
    const kept = new Set(local.map((search) => search.id));
    for (const id of unsent) if (!kept.has(id)) unsent.delete(id);
    save();
  }

  async function renewAccount(isCurrent: () => boolean) {
    await send(isCurrent);
    if (!isCurrent()) return;
    const { searches } = await remote.list();
    if (!isCurrent()) return;
    local = tidy([
      ...(clearing > 0 ? [] : searches.filter((search) => !removing.has(search.id))),
      ...local.filter((search) => unsent.has(search.id)),
    ]);
  }

  async function renewGuest(isCurrent: () => boolean) {
    const ids = [...new Set(local.flatMap((search) => search.products.map((p) => p.productId)))];
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += limits.previewIds) chunks.push(ids.slice(i, i + limits.previewIds));
    const answers = await Promise.all(chunks.map((chunk) => remote.preview(chunk)));
    if (!isCurrent()) return;
    const asked = new Set(ids);
    const found = new Map(answers.flatMap(({ products }) => products.map((p) => [p.productId, p] as const)));
    local = local.map((search) => ({
      ...search,
      products: search.products.map((p) =>
        // Not asked about: it was found while the request was on its way.
        asked.has(p.productId) ? (found.get(p.productId) ?? { ...p, flyerId: null, offerStatus: 'ended' }) : p,
      ),
    }));
  }

  /** Brings the history up to date: searches from other phones, and which offers have ended. */
  function refresh(): Promise<unknown> {
    if (owner === undefined) return Promise.resolve();
    if (state.status === 'error') emit({ status: 'loading' });
    return request(async (isCurrent) => {
      await restore(isCurrent);
      if (!isCurrent()) return;
      try {
        await (owner === null ? renewGuest(isCurrent) : renewAccount(isCurrent));
        if (!isCurrent()) return;
        save();
        emit({ status: 'ready', stale: false });
      } catch {
        if (isCurrent()) emit(local.length > 0 ? { status: 'ready', stale: true } : { status: 'error' });
      }
    });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Switches to this account's history, or to the one on the device. */
    setOwner(next: string | null): Promise<unknown> {
      if (next === owner) return Promise.resolve();
      const leaving = owner;
      owner = next;
      epoch += 1;
      loaded = false;
      local = [];
      unsent.clear();
      removing.clear();
      clearing = 0;
      requests = Promise.resolve();
      // The next person on this phone must not find it.
      if (leaving || next === null) void write(() => storage.removeItem(ACCOUNT_KEY));
      emit({ status: 'loading', stale: false });
      // Right away for an account: the history can be on screen while somebody signs in from it.
      return next === null ? request(restore) : refresh();
    },

    refresh,

    record(search: HistorySearch) {
      if (owner === undefined) return;
      local = tidy([search, ...local]);
      if (owner !== null) unsent.add(search.id);
      save();
      emit({ status: 'ready' });
      void request(async (isCurrent) => {
        await restore(isCurrent);
        if (isCurrent() && owner !== null) await send(isCurrent);
      });
    },

    remove(id: string) {
      const search = local.find((s) => s.id === id);
      if (!search) return;
      const wasUnsent = unsent.delete(id);
      local = local.filter((s) => s.id !== id);
      save();
      emit();
      if (owner === null) return;
      removing.add(id);
      void request(async (isCurrent) => {
        try {
          await remote.remove(id);
        } catch (err) {
          // One that never reached the account is gone either way.
          if (!isCurrent() || wasUnsent) return;
          local = tidy([...local, search]);
          save();
          emit();
          onError(err);
        } finally {
          if (isCurrent()) removing.delete(id);
        }
      });
    },

    /** Resolves false when the account could not be cleared; its searches are back by then. */
    async clear(): Promise<boolean> {
      const before = local;
      const unsentBefore = [...unsent];
      local = [];
      unsent.clear();
      save();
      emit();
      if (owner === null) return true;
      clearing += 1;
      let cleared = true;
      await request(async (isCurrent) => {
        try {
          await remote.clear();
        } catch (err) {
          if (!isCurrent()) return;
          cleared = false;
          local = tidy([...local, ...before]);
          for (const id of unsentBefore) unsent.add(id);
          save();
          emit();
          onError(err);
        } finally {
          if (isCurrent()) clearing -= 1;
        }
      });
      return cleared;
    },
  };
}

export type SearchHistoryStore = ReturnType<typeof createSearchHistoryStore>;
