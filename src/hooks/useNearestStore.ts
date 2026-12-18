import { useCallback, useEffect, useState } from 'react';
import type { DealOffer } from '../data/dealData';
import { getDevicePoint, Point } from '../services/location';
import { distanceKm, formatDistance, getMapStores, MapStore } from '../services/mapStores';

export interface OfferPlace {
  store: MapStore;
  /** Null unless the shopper already shares their location with the app. */
  distance: string | null;
}

/**
 * Finds the store an offer can be bought at: the flyer's own store, else the chain's nearest one,
 * else its store in the chosen city. Never asks for the location, and works out distances on the
 * device. An extra: without the stores, offers simply show no place.
 */
export function useNearestStore(cityId?: string): (offer: DealOffer) => OfferPlace | null {
  const [stores, setStores] = useState<MapStore[]>([]);
  const [point, setPoint] = useState<Point | null>(null);

  useEffect(() => {
    let active = true;
    const show = (list: MapStore[]) => active && setStores(list);
    getMapStores(show).then(show).catch(() => undefined);
    getDevicePoint({ ask: false })
      .then((result) => {
        if (active && result.status === 'ok') setPoint(result.point);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return useCallback(
    (offer) => {
      const inCity = (s: MapStore) => !cityId || s.cityId === cityId;
      const options = offer.storeLocationId
        ? stores.filter((s) => s.id === offer.storeLocationId)
        : stores.filter((s) => s.merchantId === offer.merchantId && inCity(s));
      if (options.length === 0) return null;
      if (!point) return { store: options[0], distance: null };
      const [nearest] = options
        .map((store) => ({ store, km: distanceKm(point, store) }))
        .sort((a, b) => a.km - b.km);
      return { store: nearest.store, distance: formatDistance(nearest.km) };
    },
    [stores, point, cityId],
  );
}
