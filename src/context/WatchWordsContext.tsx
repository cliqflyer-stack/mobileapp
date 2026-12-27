import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSameWord, MAX_WATCH_WORDS, WatchWord, WordSettings } from '../data/watchWords';
import { showMessage } from '../services/feedback';
import { createGuestWatchWords } from '../services/guestWatchWords';
import { ApiError } from '../services/http';
import { watchWordsApi } from '../services/watchWordsApi';
import { useAuth } from './AuthContext';

interface WatchWordsValue {
  words: readonly WatchWord[];
  status: 'loading' | 'ready' | 'error';
  /** True when the words shown could not be renewed. */
  stale: boolean;
  /** Adds a word, or changes the one with this id. Resolves to what went wrong, or null. */
  save: (id: string | null, settings: WordSettings) => Promise<string | null>;
  remove: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const WatchWordsContext = createContext<WatchWordsValue | null>(null);

/** `undefined` until the stored session has been checked, `null` when signed out. */
type Owner = string | null | undefined;

interface Loaded {
  owner: Owner;
  words: readonly WatchWord[];
  status: WatchWordsValue['status'];
  stale: boolean;
}

const empty = (owner: Owner): Loaded => ({ owner, words: [], status: 'loading', stale: false });

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';

const guestWords = createGuestWatchWords(watchWordsApi.merge, AsyncStorage);

/** Moves what was watched before signing in. When that fails it stays on the device for next time. */
async function moveGuestWords(): Promise<void> {
  const skipped = await guestWords.moveToAccount().catch(() => 0);
  if (skipped === 0) return;
  showMessage(
    'Watch list',
    `${skipped} ${skipped === 1 ? 'word' : 'words'} from this device couldn't be added to your account. You can watch up to ${MAX_WATCH_WORDS}.`,
  );
}

/** The watched words: the account's when signed in, the device's when signed out. */
export const WatchWordsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'signedIn' ? (user?.id ?? null) : null;
  const owner: Owner = authStatus === 'loading' ? undefined : userId;
  const [loaded, setLoaded] = useState<Loaded>(() => empty(undefined));
  // Someone else's words are never shown, not even for the moment before theirs have loaded.
  const current = loaded.owner === owner ? loaded : empty(owner);
  /** Counts changes, to notice an answer that was read before one of them. */
  const changes = useRef(0);

  /** Applies only while the same person is signed in. */
  const update = useCallback(
    (change: (state: Loaded) => Loaded) =>
      setLoaded((state) => (state.owner === owner ? change(state) : change(empty(owner)))),
    [owner],
  );

  const latestOwner = useRef(owner);
  useEffect(() => {
    latestOwner.current = owner;
  }, [owner]);

  const refresh = useCallback(async () => {
    if (owner === undefined) return;
    update((state) => (state.status === 'error' ? { ...state, status: 'loading' } : state));
    if (owner !== null) await moveGuestWords();
    for (;;) {
      const before = changes.current;
      try {
        const words = owner === null ? await guestWords.list() : (await watchWordsApi.list()).words;
        if (latestOwner.current !== owner) return;
        if (changes.current !== before) continue;
        update((state) => ({ ...state, words, status: 'ready', stale: false }));
      } catch {
        if (latestOwner.current !== owner) return;
        update((state) => (state.status === 'ready' ? { ...state, stale: true } : { ...state, status: 'error' }));
      }
      return;
    }
  }, [owner, update]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the words of whoever uses the app now
    void refresh();
  }, [refresh]);

  const { words, status, stale } = current;

  const save = useCallback(
    async (id: string | null, settings: WordSettings) => {
      if (owner === undefined) return 'Something went wrong. Please try again.';
      const existing = words.find((word) => word.id === id);
      if (words.some((word) => word.id !== id && isSameWord(word.word, settings.word))) {
        return 'You are already watching this word.';
      }
      if (!existing && words.length >= MAX_WATCH_WORDS) {
        return `You can watch up to ${MAX_WATCH_WORDS} words. Remove one first.`;
      }
      try {
        const saved =
          owner === null
            ? await (existing ? guestWords.update({ ...existing, ...settings }) : guestWords.add(settings))
            : (await (existing ? watchWordsApi.update(existing.id, settings) : watchWordsApi.add(settings))).word;
        if (latestOwner.current !== owner) return null;
        changes.current += 1;
        update((state) => ({
          ...state,
          words: state.words.some((word) => word.id === saved.id)
            ? state.words.map((word) => (word.id === saved.id ? saved : word))
            : [saved, ...state.words],
        }));
        return null;
      } catch (err) {
        return messageOf(err);
      }
    },
    [owner, words, update],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await (owner === null ? guestWords.remove(id) : watchWordsApi.remove(id));
        if (latestOwner.current !== owner) return;
        changes.current += 1;
        update((state) => ({ ...state, words: state.words.filter((word) => word.id !== id) }));
      } catch (err) {
        showMessage('Watch list', messageOf(err));
      }
    },
    [owner, update],
  );

  const value = useMemo<WatchWordsValue>(
    () => ({ words, status, stale, save, remove, refresh }),
    [words, status, stale, save, remove, refresh],
  );

  return <WatchWordsContext.Provider value={value}>{children}</WatchWordsContext.Provider>;
};

export function useWatchWords(): WatchWordsValue {
  const value = useContext(WatchWordsContext);
  if (!value) throw new Error('useWatchWords must be used inside <WatchWordsProvider>');
  return value;
}
