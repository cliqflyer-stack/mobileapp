import React, { useCallback } from 'react';
import { FlyerListPage } from '../components/flyer/FlyerListPage';
import { StoreFlyer } from '../data/flyerData';
import { Category, getFlyers } from '../services/api';

interface WeeklyFlyersScreenProps {
  /** Only this category's stores. Null shows every store. */
  category: Category | null;
  onBack: () => void;
  onFlyerPress: (flyerId: string, listIds: string[]) => void;
}

/** Every current flyer, opened from "See all" on the home page. */
export const WeeklyFlyersScreen: React.FC<WeeklyFlyersScreenProps> = ({
  category,
  onBack,
  onFlyerPress,
}) => {
  const categoryId = category?.id;
  const load = useCallback(
    async (onRefresh: (flyers: StoreFlyer[]) => void) => {
      const inCategory = (flyers: StoreFlyer[]) =>
        categoryId ? flyers.filter((flyer) => flyer.categoryId === categoryId) : flyers;
      return inCategory(await getFlyers((fresh) => onRefresh(inCategory(fresh))));
    },
    [categoryId],
  );

  return (
    <FlyerListPage
      title="This week's flyers"
      subtitle={category?.name}
      grid
      emptyTitle={category ? `Nothing in ${category.name} this week` : 'No flyers this week'}
      load={load}
      onBack={onBack}
      backLabel="Explore"
      onFlyerPress={onFlyerPress}
    />
  );
};
