/**
 * Layout metrics for the AI Home screen. The composer and chips follow Figma node 509:10
 * (402 x 869 frame); the background was measured from node 67:1435.
 */
export const aiHome = {
  frame: { width: 402, height: 875 },
  gutter: 22,
  /** Bottom block ends 72 above the frame edge: 34 home indicator + 38. */
  homeIndicatorHeight: 34,
  bottomGap: 38,
  touchTarget: 44,
  /** Longest text the search boxes accept. */
  maxQueryLength: 255,
  /** Back chevron: its width, height and line weight inside the 44pt glass circle. */
  backChevron: { width: 7, height: 14, stroke: 2.2 },
  wordmark: {
    width: 260,
    height: 138,
    offsetX: 27,
    offsetY: -3.5,
    /** Centre of the visible lettering inside the padded PNG, as a fraction of its size. */
    inkCenter: { x: 0.413, y: 0.625 },
  },
  /** Results view header: the wordmark lands in its centre at this fraction of its home size. */
  resultsHeader: { logoScale: 0.32 },
  /** Radial glow: centre and radii in frame coordinates. */
  glow: { cx: 201, cy: 636.364, rx: 201, ry: 795.455, opacity: 0.75 },
  /** Decorative line art behind the content. */
  shapes: { left: -81.5, top: 149.5, width: 491, height: 418, opacity: 0.1 },
  /** White search card: the text on top, mic and send along the bottom right. */
  composer: {
    radius: 22,
    height: 101,
    inputTop: 3,
    inputHeight: 44,
    textInset: 14,
    actionsRight: 21,
    actionsBottom: 4,
    /** Puts the mic and send centres 48 apart. */
    actionsGap: 4,
    mic: { width: 12, height: 18 },
  },
  /** Send button: a disc holding the square that is turned into a diamond. */
  send: { size: 38, diamondSize: 15, diamondRadius: 2 },
  text: { size: 14, chipSize: 12, chipLineHeight: 15 },
  chips: {
    marginTop: 27,
    height: 40,
    radius: 22,
    columnGap: 10,
    rowGap: 12,
    paddingHorizontal: 8,
  },
  /** The results after they were swiped down: they rest `gap` below the search card, over the chips. */
  dockedResults: {
    gap: 14,
    /** What still shows above the home indicator once they are pulled lower to uncover the chips. */
    peek: 44,
  },
  /** AI results view (Figma 67:955). Sizes are points. */
  results: {
    sheetRadius: 28,
    cardRadius: 22,
    cardPadding: 18,
    /** Side padding of the sheet content, and the gaps between its blocks. */
    edge: 20,
    gap: 14,
    sectionGap: 20,
    groupGap: 24,
    thumbWidth: 72,
    thumbHeight: 76,
    thumbRadius: 12,
    thumb: 72,
    addHeight: 36,
    footerHeight: 28,
    addRadius: 20,
    chipHeight: 28,
    pillHeight: 32,
    buttonHeight: 50,
    /** Added-products button in the header: the icon with its count badge on the corner. */
    notes: { width: 34, height: 32, badge: 19 },
    emblem: 30,
    art: 160,
    type: {
      micro: 10,
      eyebrow: 11,
      small: 12,
      smallLine: 17,
      body: 14,
      bodyLine: 20,
      query: 18,
      queryLine: 26,
      title: 14,
      heading: 18,
      price: 26,
      total: 38,
      badge: 8,
    },
  },
} as const;
