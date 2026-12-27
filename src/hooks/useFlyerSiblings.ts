import { useEffect, useState } from 'react';
import type { StoreFlyer } from '../data/flyerData';
import { getFlyers } from '../services/api';

/**
 * The flyers to swipe between, in the order of the list the shopper came from, or every current
 * flyer when they came from somewhere else. Empty until known, and when there is nothing to swipe
 * to. Set once per visit, so a refresh in the background never moves the flyers around.
 */
export function useFlyerSiblings(flyerId?: string, listIds?: readonly string[]): StoreFlyer[] {
  const [siblings, setSiblings] = useState<StoreFlyer[]>([]);
  // Only the flyer the visit began with decides; swiping changes `flyerId`.
  const [opened] = useState({ flyerId, listIds });

  useEffect(() => {
    let active = true;
    getFlyers()
      .then((all) => {
        const has = (list: StoreFlyer[]) => list.length > 1 && list.some((f) => f.id === opened.flyerId);
        const listed = (opened.listIds ?? [])
          .map((id) => all.find((f) => f.id === id))
          .filter((f): f is StoreFlyer => Boolean(f));
        const next = has(listed) ? listed : has(all) ? all : [];
        if (active) setSiblings(next);
      })
      // An extra: without the list, the flyer simply stands alone.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [opened]);

  return siblings;
}
