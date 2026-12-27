import type { WatchWord, WordSettings } from '../data/watchWords';
import type { GuestWatchStorage } from './guestWatchlist';

/**
 * The watched words of someone without an account. They live on the device only, until the next
 * sign-in moves them to the account.
 *
 * Free of React and React Native: storage and the API are passed in.
 */

const GUEST_KEY = 'swippe:watch-words:guest';

export function createGuestWatchWords(
  merge: (words: WatchWord[]) => Promise<{ skipped: string[] }>,
  storage: GuestWatchStorage,
) {
  let queue: Promise<unknown> = Promise.resolve();

  /** One at a time, so that no change is lost to another that started from the same list. */
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  }

  /** Throws when the device cannot be read: an empty list would then be saved over the real one. */
  async function load(): Promise<WatchWord[]> {
    const text = await storage.getItem(GUEST_KEY);
    try {
      const words: unknown = JSON.parse(text ?? '[]');
      return Array.isArray(words)
        ? words.filter((word: Partial<WatchWord> | null) => Boolean(word?.id && word.word && word.sort && word.addedAt))
        : [];
    } catch {
      return [];
    }
  }

  const change = (apply: (words: WatchWord[]) => WatchWord[]) =>
    inTurn(async () => {
      const next = apply(await load());
      await (next.length > 0 ? storage.setItem(GUEST_KEY, JSON.stringify(next)) : storage.removeItem(GUEST_KEY));
    });

  return {
    list: () => inTurn(load),

    async add(settings: WordSettings): Promise<WatchWord> {
      const word: WatchWord = {
        ...settings,
        id: `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
        addedAt: new Date().toISOString(),
      };
      await change((words) => [word, ...words]);
      return word;
    },

    async update(word: WatchWord): Promise<WatchWord> {
      await change((words) => words.map((other) => (other.id === word.id ? word : other)));
      return word;
    },

    remove: (id: string) => change((words) => words.filter((word) => word.id !== id)),

    /**
     * Moves the words to the account that is signed in and says how many did not fit. They stay on
     * the device until the account has them, so a failed move is simply tried again.
     */
    async moveToAccount(): Promise<number> {
      const words = await inTurn(load);
      if (words.length === 0) return 0;
      const { skipped } = await merge(words);
      const moved = new Set(words.map((word) => word.id));
      await change((now) => now.filter((word) => !moved.has(word.id)));
      return skipped.length;
    },
  };
}
