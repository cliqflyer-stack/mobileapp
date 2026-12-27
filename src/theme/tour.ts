/** Sizes of the first-time tour: the highlight on the app and the card that explains it. */
export const tour = {
  /** Space between a highlighted element and the edge of its highlight. */
  highlightPadding: 6,
  /** Closest the highlight and the card come to the sides of the screen. */
  highlightMargin: 8,
  cardMargin: 24,
  cardMaxWidth: 400,
  /** Between the highlight and the card. */
  gap: 14,
  /** Small elements get a highlight of this size. One that would be cut shorter than it is left out. */
  minHighlight: 44,
  /** The most of the free height the card takes. With larger text it scrolls. */
  cardShare: 0.7,
  touch: 44,
  type: { count: 12, title: 18, body: 14, bodyLine: 20, action: 14 },
} as const;
