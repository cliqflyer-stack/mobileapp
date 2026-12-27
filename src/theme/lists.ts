/** Sizes of the Shopping list and Watch list screens (Figma 8:28998 and 8:29085, 402pt wide). */
export const lists = {
  gutter: 24,
  touch: 44,
  chipHeight: 32,
  cardGap: 18,
  checkbox: 20,
  thumb: { width: 48, height: 48 },
  stepper: { width: 92, height: 32 },
  /** The add item field, the store list under it and that list's rows. */
  addBar: { height: 64, inputHeight: 28, panelHeight: 300, minPanelHeight: 200, optionHeight: 56 },
  /** The sheets for sharing a list. */
  shareArt: { width: 216, height: 126 },
  personHeight: 56,
  avatar: 36,
  watchThumb: { width: 76, height: 76 },
  /** A deal in the row under a watched word. */
  wordCard: { width: 136, imageHeight: 84, maxScale: 2 },
  type: {
    tiny: 11,
    small: 12,
    body: 13,
    name: 14,
    input: 16,
    section: 17,
    price: 18,
    watchPrice: 27,
    title: 29,
    total: 34,
  },
} as const;
