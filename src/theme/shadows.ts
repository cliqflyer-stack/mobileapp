import type { ViewStyle } from 'react-native';

/**
 * Figma drop shadows. boxShadow is drawn outside the view, so it survives `overflow: 'hidden'`
 * on the same view (the older shadow* props are clipped by it on iOS).
 */
export const shadows = {
  /** Flyer cards and deal tickets. */
  card: { boxShadow: '0px 4px 12px 0px rgba(0, 0, 0, 0.12)' },
  /** The floating bottom bar and its active capsule. */
  dock: { boxShadow: '0px 4px 16px 0px rgba(0, 0, 0, 0.25)' },
} satisfies Record<string, ViewStyle>;
