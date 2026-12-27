/** The parts of the app the tour can highlight. Each is marked with `useTourTarget`. */
export type TourTargetId = 'search' | 'flyers' | 'list' | 'ai' | 'location';

export interface TourStep {
  target: TourTargetId;
  title: string;
  text: string;
}

/** The first-time tour, in order. Every target is on Explore. Keep the words true to what the app does. */
const STEPS: readonly TourStep[] = [
  {
    target: 'search',
    title: 'Find what you need',
    text: 'Search stores, flyers and products, or open the map to see stores near you.',
  },
  {
    target: 'flyers',
    title: 'Browse this week’s flyers',
    text: 'Tap a flyer to open it. Tap a product in it to add it to your list.',
  },
  {
    target: 'list',
    title: 'Keep your list here',
    text: 'Everything you add is saved here. You can type your own items too.',
  },
  {
    target: 'ai',
    title: 'Ask SwippeAI',
    text: 'Tell it what you want to buy and it compares prices for you.',
  },
];

const CHOOSE_LOCATION: TourStep = {
  target: 'location',
  title: 'See stores near you',
  text: 'Choose your location to get flyers from stores around you.',
};

const CHANGE_LOCATION: TourStep = {
  target: 'location',
  title: 'See stores near you',
  text: 'Change your location here any time.',
};

/** The last step offers to choose a location, or only shows where it is when there is one already. */
export const tourSteps = (hasLocation: boolean): readonly TourStep[] => [
  ...STEPS,
  hasLocation ? CHANGE_LOCATION : CHOOSE_LOCATION,
];
