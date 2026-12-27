/**
 * Pan and zoom math for the flyer viewer. A point of the flyer, at fit-to-width size, appears on
 * screen at `translate + scale * point`. These are worklets, so gestures can run them on the UI
 * thread; each is declared before the ones that call it.
 */
export interface Viewport {
  /** Width of the viewer. The flyer fills it at scale 1. */
  width: number;
  height: number;
  /** Height of the flyer at scale 1. */
  contentHeight: number;
  /** Space kept below the flyer's end, such as what the details sheet covers. */
  bottomInset: number;
  /** Height of what follows the flyer's end and can be scrolled to. It does not zoom. */
  tailHeight?: number;
}

export interface Transform {
  scale: number;
  x: number;
  y: number;
}

/** A product's place on the flyer, in fractions of its width and height. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_SCALE = 4;
/** The most a flyer zooms by itself, leaving the neighbouring products in view. */
const FOCUS_MAX_SCALE = 3;

export function clampScale(scale: number): number {
  'worklet';
  return Math.min(MAX_SCALE, Math.max(1, scale));
}

/** The furthest left the flyer can sit without showing a gap on its right. */
export function minX(scale: number, view: Viewport): number {
  'worklet';
  return view.width * (1 - scale);
}

/** The furthest up the flyer can sit while its end still clears what covers the bottom. */
export function minY(scale: number, view: Viewport): number {
  'worklet';
  return Math.min(0, view.height - view.bottomInset - (view.tailHeight ?? 0) - view.contentHeight * scale);
}

export function clampX(x: number, scale: number, view: Viewport): number {
  'worklet';
  return Math.min(0, Math.max(minX(scale, view), x));
}

export function clampY(y: number, scale: number, view: Viewport): number {
  'worklet';
  return Math.min(0, Math.max(minY(scale, view), y));
}

/** Zooms by `factor`, keeping the flyer point under (focalX, focalY) where it is. */
export function zoomAt(
  from: Transform,
  factor: number,
  focalX: number,
  focalY: number,
  view: Viewport,
): Transform {
  'worklet';
  const scale = clampScale(from.scale * factor);
  const ratio = scale / from.scale;
  return {
    scale,
    x: clampX(focalX - (focalX - from.x) * ratio, scale, view),
    y: clampY(focalY - (focalY - from.y) * ratio, scale, view),
  };
}

/** Zoomed in on a product, centred in the part of the viewer that nothing covers. */
export function focusOn(box: Box, view: Viewport): Transform {
  const visible = Math.max(1, view.height - view.bottomInset);
  // About half the width, or less if the product and its ring would not fit the height.
  const scale = clampScale(
    Math.min(0.5 / box.width, visible / (box.height * view.contentHeight * 1.5), FOCUS_MAX_SCALE),
  );
  return {
    scale,
    x: clampX(view.width / 2 - (box.x + box.width / 2) * view.width * scale, scale, view),
    y: clampY(visible / 2 - (box.y + box.height / 2) * view.contentHeight * scale, scale, view),
  };
}
