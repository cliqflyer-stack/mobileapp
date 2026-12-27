/**
 * Motion tokens for the launch splash. Durations are milliseconds.
 *
 * The pacing follows a natural app launch: the complete logo is on screen from the first frame
 * (it is part of the native splash image), zooms in gently while its corner square turns, then
 * dissolves into the app, which is already drawn underneath.
 */
export const splashMotion = {
  /**
   * iOS and web: width of the logo on screen, before it is tilted. The native splash image (assets/
   * splash-wordmark.png, 1352 px) is wider than the logo so the tilted corners fit, and shown at
   * `imageWidth` 260 in app.json, which keeps its pixels the same size as this 240 dp logo.
   */
  logoWidth: 240,
  /**
   * iOS and web: how far above the exact center the logo sits, in dp. The native splash image
   * carries twice this much transparent padding below the logo (plus an equal strip above and
   * below for the tilt), which is what lifts it there, so the two must change together.
   */
  logoLift: 40,
  /**
   * Android: width of the logo, in dp, in the native splash and in the animated one. Android shows
   * just a 192 dp circle from the middle of the splash icon, so the logo has to be smaller than
   * `logoWidth` and exactly centered (assets/splash-wordmark-android.png, 288 dp square at
   * `imageWidth` 288). The zoom starts from this size, so nothing jumps.
   */
  androidLogoWidth: 180,
  /** Android: the native splash takes a few frames to go away. The logo holds still that long. */
  androidHandover: 100,
  /**
   * The whole logo (wordmark, "the" and square) leans this many degrees, counter-clockwise, like
   * the reference video. The native splash image is drawn with the same lean; change both.
   */
  logoTilt: 5.7,
  /**
   * The logo grows from its native splash size to this many times that size, about its own center.
   * The zoom runs a little past `minVisible`, so it is still easing out as the dissolve starts.
   */
  logoZoom: 1.2,
  logoZoomDuration: 1400,
  /** Control points of the cubic-bezier curve: soft start, long settle, no overshoot. */
  logoZoomEasing: [0.4, 0, 0.2, 1],
  /**
   * The white square in the logo's corner turns slowly and without pause, in place, like the
   * reference video: 90 degrees take this long (about 19 degrees a second). A square looks the
   * same every 90 degrees, so the loop has no seam.
   */
  squareSpinPeriod: 4700,
  /**
   * Soft shadow under the square, down and to the right. The offset is fixed on screen (the
   * square turns, the light does not), in dp. `opacity` is the strongest the shadow gets.
   */
  squareShadow: { offsetX: 3, offsetY: 4, blur: 6, opacity: 0.3 },
  /** The shadow fades in, because the native splash image it replaces has none. */
  squareShadowIn: 300,
  /** The background doodles fade in for the same reason: the native splash is plain lime. */
  patternIn: 300,
  /** Shortest time the splash stays up, counted from its first frame. */
  minVisible: 1200,
  /** Same, with reduce motion on: nothing turns or zooms, the logo just holds. */
  minVisibleReducedMotion: 500,
  /** Dissolve into the app. */
  fadeOut: 260,
} as const;

/**
 * Motion tokens for the AI screen's search transition. One progress value (0 = home, 1 = results)
 * drives both the results sheet and the logo, so they always move together. Durations are
 * milliseconds.
 */
export const aiTransitionMotion = {
  /** Home to results, and back. The same time both ways so the motion reads as one gesture. */
  duration: 520,
  /** Control points of the cubic-bezier curve: quick start, long settle, like a native sheet. */
  easing: [0.32, 0.72, 0, 1],
  /**
   * Dragging the results down to go back. A touch must move `swipeSlop` points downward before the
   * sheet follows it; letting go past `swipeCloseShare` of the screen height, or faster than
   * `swipeCloseVelocity` points a second, goes back. Otherwise the sheet returns in `swipeSettle`.
   */
  swipeSlop: 12,
  swipeCloseShare: 0.25,
  swipeCloseVelocity: 800,
  swipeSettle: 260,
  /** Reduce motion: nothing moves, the results and the logo just cross-fade this quickly. */
  reducedDuration: 160,
  /** One breath of the loading placeholders, and how far they dim at the dimmest point. */
  skeletonPulse: 800,
  skeletonDepth: 0.45,
} as const;

/** Motion tokens for the floating tab bar: the selection sliding, and the bar leaving and returning. */
export const tabBarMotion = {
  slideDuration: 280,
  /** Control points of the cubic-bezier curve: quick start, soft landing, no overshoot. */
  easing: [0.32, 0.72, 0, 1],
} as const;

/** Motion tokens for swiping from one flyer to the next. */
export const flyerSwipeMotion = {
  /** A drag must move this many points before it counts as sideways or up and down. */
  axisSlop: 4,
  /** Letting go past this share of the width, or faster than this many points a second, turns the page. */
  turnShare: 0.28,
  turnVelocity: 450,
  /** How much of the finger's movement the first and last flyers still follow outwards. */
  edgeResistance: 0.25,
  spring: { damping: 28, stiffness: 240, mass: 1, overshootClamping: true },
  /** The next flyer's store name and dates fading in, and how faint they start. */
  headerFade: 220,
  headerDim: 0.35,
  controlsFade: 160,
} as const;

/** Motion tokens for the shared bottom sheet. It moves like the product details on a flyer. */
export const bottomSheetMotion = {
  /** Never past its resting place, where the page would show under the sheet. */
  openSpring: { damping: 25, stiffness: 320, mass: 1, overshootClamping: true },
  closeDuration: 220,
  /** The page behind darkening. */
  scrimFade: 220,
  /** A touch on the top of the sheet must move this many points down before the sheet follows it. */
  swipeSlop: 6,
  /** Letting go past this share of its height, or faster than this many points a second, closes it. */
  closeShare: 0.3,
  closeVelocity: 800,
} as const;

/** Motion tokens for the store sheet on the map: sliding in and out, and being swiped down to close. */
export const mapSheetMotion = {
  slideDuration: 280,
  /** Control points of the cubic-bezier curve: quick start, soft landing, no overshoot. */
  easing: [0.32, 0.72, 0, 1],
  /** A touch must move this many points downward before the sheet follows it. */
  swipeSlop: 8,
  /** Letting go past this share of its height, or faster than this many points a second, closes it. */
  closeShare: 0.25,
  closeVelocity: 800,
} as const;

/** Motion tokens for the shopping list count in a header, when it changes. */
export const listCountMotion = {
  /** The badge grows to this many times its size, then springs back. */
  popScale: 1.5,
  popDuration: 140,
  settle: { damping: 9, stiffness: 220, mass: 0.8 },
  /** With the last item gone, the badge shrinks away in this time instead. */
  leaveDuration: 220,
  /** The ring spreads to this many times the badge's size while it fades from this opacity. */
  ringScale: 2.6,
  ringOpacity: 0.5,
  ringDuration: 700,
} as const;

/** Motion tokens for the first-time tour. */
export const tourMotion = {
  /** Lets a screen change finish before anything is measured. */
  settle: 400,
  fadeIn: 220,
  /** The highlight and the card moving to the next step. */
  moveDuration: 320,
  /** Control points of the cubic-bezier curve: quick start, soft landing, no overshoot. */
  easing: [0.32, 0.72, 0, 1],
} as const;
