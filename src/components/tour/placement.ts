import { tour } from '../../theme/tour';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PlacementInput {
  /** The highlighted element, measured inside the tour's own area. Null when it could not be measured. */
  target: Box | null;
  cardHeight: number;
  area: { width: number; height: number };
  /** Kept free at the top, for the status bar, and at the bottom, for the tab bar. */
  top: number;
  bottom: number;
}

export interface Placement {
  highlight: Box | null;
  cardTop: number;
}

/** Space around an element. Small ones, such as a line of text, get more, up to the smallest highlight. */
const padding = (size: number) => Math.max(tour.highlightPadding, (tour.minHighlight - size) / 2);

/**
 * Where the highlight and its card go: the card under the highlight when it fits there, else above.
 * A highlight too tall for either is cut short, so the card never covers what it explains.
 */
export function placeTour({ target, cardHeight, area, top, bottom }: PlacementInput): Placement {
  const lowest = area.height - bottom;
  const centred: Placement = {
    highlight: null,
    cardTop: Math.max(top, top + (lowest - top - cardHeight) / 2),
  };
  if (!target || target.width <= 0 || target.height <= 0) return centred;

  const padX = padding(target.width);
  const padY = padding(target.height);
  const left = Math.max(tour.highlightMargin, target.x - padX);
  const right = Math.min(area.width - tour.highlightMargin, target.x + target.width + padX);
  const start = Math.max(top, target.y - padY);
  // Something on the page stops above the tab bar. A tab is in the bar, and may reach the edge.
  // Judged by its middle: Android rounds to whole pixels, so a tab can start a hair above the bar.
  const floor = target.y + target.height / 2 < lowest ? lowest : area.height;
  const end = Math.min(floor, target.y + target.height + padY);
  if (right <= left || end <= start) return centred;

  const highlight: Box = { x: left, y: start, width: right - left, height: end - start };
  const below = end + tour.gap;
  if (below + cardHeight <= lowest) return { highlight, cardTop: below };
  const above = start - tour.gap - cardHeight;
  if (above >= top) return { highlight, cardTop: above };

  const cardTop = lowest - cardHeight;
  const height = cardTop - tour.gap - start;
  return height >= tour.minHighlight ? { highlight: { ...highlight, height }, cardTop } : centred;
}
