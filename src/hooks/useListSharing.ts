import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { ListSharing, sharingApi } from '../services/sharingApi';

const LIST_EVERY_MS = 5_000;
/** People come and go far less often than items change. */
const PEOPLE_EVERY_MS = 30_000;

interface ListSharingValue {
  /** Null while unknown: signed out, not loaded yet, or no connection so far. */
  sharing: ListSharing | null;
  setSharing: (sharing: ListSharing) => void;
  /** Reads the people and the items again, after somebody joined or left. */
  refresh: () => Promise<void>;
}

/**
 * Who shares the shopping list. While `active`, other people's changes to a shared list show up
 * within a few seconds; nothing is asked while the app is in the background.
 */
export function useListSharing(active: boolean): ListSharingValue {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;
  const { refresh: refreshList } = useShoppingList();
  /** Kept with the account it belongs to, so the next one never sees it. */
  const [known, setKnown] = useState<{ userId: string; sharing: ListSharing } | null>(null);
  const sharing = known && known.userId === userId ? known.sharing : null;
  const isShared = (sharing?.people.length ?? 0) > 1;

  const setSharing = useCallback(
    (next: ListSharing) => userId !== null && setKnown({ userId, sharing: next }),
    [userId],
  );

  const refreshPeople = useCallback(async () => {
    if (userId === null) return;
    // On a failure what is shown stays; the next round asks again.
    await sharingApi.get().then(setSharing, () => undefined);
  }, [userId, setSharing]);

  const refresh = useCallback(async () => {
    await Promise.all([refreshPeople(), refreshList()]);
  }, [refreshPeople, refreshList]);

  useWhileOnScreen(active && userId !== null, refreshPeople, PEOPLE_EVERY_MS);
  useWhileOnScreen(active && isShared, refreshList, LIST_EVERY_MS);

  useEffect(() => {
    if (active) void refreshPeople();
  }, [active, refreshPeople]);

  return { sharing, setSharing, refresh };
}

/** Repeats `work` while the app is in front, one at a time, and at once when it comes back there. */
function useWhileOnScreen(active: boolean, work: () => Promise<void>, everyMs: number): void {
  useEffect(() => {
    if (!active) return;
    let busy = false;
    const run = () => {
      if (busy) return;
      busy = true;
      void work().finally(() => {
        busy = false;
      });
    };
    const timer = setInterval(() => AppState.currentState === 'active' && run(), everyMs);
    const sub = AppState.addEventListener('change', (next) => next === 'active' && run());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [active, work, everyMs]);
}
