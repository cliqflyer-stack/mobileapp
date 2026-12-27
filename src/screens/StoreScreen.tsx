import React, { useCallback } from 'react';
import { FlyerListPage } from '../components/flyer/FlyerListPage';
import { StoreFlyer } from '../data/flyerData';
import { getStoreFlyers } from '../services/api';
import { StoreRef } from '../services/searchApi';

interface StoreScreenProps {
  store: StoreRef;
  onBack: () => void;
  onFlyerPress: (flyerId: string, listIds: string[]) => void;
}

/** A franchise or one of its stores, with its current flyers. */
export const StoreScreen: React.FC<StoreScreenProps> = ({ store, onBack, onFlyerPress }) => {
  const { merchantId, storeLocationId } = store;
  const load = useCallback(
    (onRefresh: (flyers: StoreFlyer[]) => void) => getStoreFlyers(merchantId, storeLocationId, onRefresh),
    [merchantId, storeLocationId],
  );

  return (
    <FlyerListPage
      clearsTabBar
      title={store.title}
      subtitle={store.subtitle}
      emptyTitle="No current flyers"
      load={load}
      onBack={onBack}
      onFlyerPress={onFlyerPress}
    />
  );
};
