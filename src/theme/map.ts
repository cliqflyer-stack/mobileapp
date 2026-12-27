/** Sizes of the store map (Figma 252:5764 and 252:5963, 402pt wide). */
export const mapSizes = {
  gutter: 24,
  touch: 44,
  headerGap: 14,
  fieldHeight: 48,
  chipHeight: 32,
  controlGap: 10,
  logo: 20,
  cardRadius: 20,
  sheetRadius: 28,
  handle: { width: 36, height: 4 },
  closeDisc: 32,
  /** Close estimates of the store count card and the store sheet, until they are measured. */
  cardHeight: 92,
  sheetHeight: 396,
  flyer: { height: 148, imageWidth: 132 },
  actionHeight: 48,
  type: {
    title: 22,
    store: 20,
    card: 16,
    field: 14,
    body: 12,
    small: 11,
    tiny: 10,
  },
} as const;
