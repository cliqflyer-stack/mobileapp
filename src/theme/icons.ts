/** Icon sizes used across the Figma file, in points. */
export const iconSizes = {
  /** Beside small print. */
  inline: 13,
  /** Inside chips, steppers and other small pills. */
  compact: 14,
  /** Trailing chevrons and icons inside small buttons. */
  small: 16,
  /** Inside fields, pills and map controls. */
  control: 18,
  /** Headers, buttons, tabs and icon tiles. */
  standard: 20,
  /** Add actions on cards. */
  action: 22,
  /** The history and list buttons at the top of the AI screens and the store flyer. */
  header: 24,
  /** The one large icon of a screen. */
  hero: 32,
} as const;

/** Line weight of every icon, whatever its size (measured on the Figma exports). */
export const iconStroke = 1.8;
