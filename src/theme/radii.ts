export const radii = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 28, // Hero artwork card
  full: 9999, // Pill shapes
} as const;

export type RadiiToken = keyof typeof radii;
