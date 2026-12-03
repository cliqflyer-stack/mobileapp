/**
 * Layout metrics for the AI Home screen, measured from Figma node 67:1435
 * (402 x 875 frame).
 */
export const aiHome = {
  frame: { width: 402, height: 875 },
  gutter: 22,
  /** Back button sits this far below the status bar (Figma status bar ends at 50). */
  statusBarHeight: 50,
  backTopGap: 17,
  /** Bottom block ends 62 above the frame edge: 34 home indicator + 28. */
  homeIndicatorHeight: 34,
  bottomGap: 28,
  touchTarget: 44,
  backRadius: 22,
  wordmark: { width: 260, height: 138, offsetX: 27, offsetY: -3.5 },
  /** Radial glow: centre and radii in frame coordinates. */
  glow: { cx: 201, cy: 636.364, rx: 201, ry: 795.455, opacity: 0.75 },
  /** Decorative line art behind the content. */
  shapes: { left: -81.5, top: 149.5, width: 491, height: 418, opacity: 0.1 },
  /** Where each glyph sits inside its 44pt button. */
  iconOffsets: {
    backIcon: { left: 17.15, top: 15.15 },
    searchIcon: { left: 13.8, top: 12.9 },
    quickIcon: { left: 13.6, top: 12.1 },
    dropdownIcon: { left: 212.65, top: 19.4 },
    addIcon: { left: 13.8, top: 13.8 },
    micIcon: { left: 15.15, top: 11.15 },
  },
  composer: {
    radius: 22,
    inputRadius: 20,
    inset: 1,
    inputHeight: 62,
    toolbarHeight: 46,
    textLeft: 50,
    textRight: 12,
  },
  text: { size: 14, lineHeight: 17.5, chipSize: 12, chipLineHeight: 15 },
  chips: {
    marginTop: 24,
    height: 40,
    radius: 22,
    columnGap: 10,
    rowGap: 12,
    paddingHorizontal: 8,
  },
} as const;
