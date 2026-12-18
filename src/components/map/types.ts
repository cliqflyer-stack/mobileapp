import type { Point } from '../../services/location';
import type { MapStore } from '../../services/mapStores';

/** A store with its distance from the shopper, when their location is known. */
export type PlacedStore = MapStore & { distance: string | null };

export interface StoreMapProps {
  stores: PlacedStore[];
  selectedId: string | null;
  /** The shopper's position, only once they have allowed location. */
  userPoint: Point | null;
  /** The points to frame. The camera moves when these change. */
  focus: Point[];
  onSelect: (id: string) => void;
  onDeselect: () => void;
}

export interface StoreMapRef {
  zoomIn: () => void;
  zoomOut: () => void;
  centerOn: (point: Point) => void;
}

/** The smallest area a camera frames, so a single store is not shown at rooftop zoom. */
export const MIN_SPAN_DEGREES = 0.03;
