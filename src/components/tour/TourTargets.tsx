import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import type { TourTargetId } from '../../data/tourSteps';
import { ScreenFocusContext } from '../ui/screenFocus';
import type { Box } from './placement';

type Host = React.ComponentRef<typeof View>;
type HostRef = RefObject<Host | null>;

interface TourTargets {
  add: (id: TourTargetId, ref: HostRef) => () => void;
  /** A target has a new size or place. */
  moved: () => void;
  onMoved: (listener: () => void) => () => void;
  /** Where a target is inside `container`, or null when it is not on screen. */
  measure: (id: TourTargetId, container: HostRef) => Promise<Box | null>;
}

const NOTHING: TourTargets = {
  add: () => () => {},
  moved: () => {},
  onMoved: () => () => {},
  measure: () => Promise.resolve(null),
};

const TourTargetsContext = createContext<TourTargets>(NOTHING);

/** How long a measurement may take: a view that has just left the screen never answers. */
const MEASURE_MS = 300;

const inWindow = (host: Host | null | undefined) =>
  new Promise<Box | null>((resolve) => {
    if (!host) return resolve(null);
    const timer = setTimeout(() => resolve(null), MEASURE_MS);
    host.measureInWindow((x, y, width, height) => {
      clearTimeout(timer);
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    });
  });

/** Knows which views the tour can highlight. Goes around both the screens and the tour. */
export const TourTargetsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const targets = useRef(new Map<TourTargetId, HostRef>());
  const listeners = useRef(new Set<() => void>());

  const value = useMemo<TourTargets>(
    () => ({
      add: (id, ref) => {
        const known = targets.current;
        known.set(id, ref);
        return () => {
          if (known.get(id) === ref) known.delete(id);
        };
      },
      moved: () => listeners.current.forEach((listener) => listener()),
      onMoved: (listener) => {
        const all = listeners.current;
        all.add(listener);
        return () => {
          all.delete(listener);
        };
      },
      measure: async (id, container) => {
        const [box, origin] = await Promise.all([
          inWindow(targets.current.get(id)?.current),
          inWindow(container.current),
        ]);
        // Relative to the container: the window starts elsewhere on the web and under Android's status bar.
        return box && origin ? { ...box, x: box.x - origin.x, y: box.y - origin.y } : null;
      },
    }),
    [],
  );

  return <TourTargetsContext.Provider value={value}>{children}</TourTargetsContext.Provider>;
};

export const useTourTargets = () => useContext(TourTargetsContext);

/** Marks a view as something the tour can highlight: spread the result on it. */
export function useTourTarget(id: TourTargetId) {
  const { add, moved } = useTourTargets();
  // False in the frozen copy of a screen being left.
  const onShow = useContext(ScreenFocusContext);
  const ref = useRef<Host>(null);

  useEffect(() => (onShow ? add(id, ref) : undefined), [onShow, add, id]);

  const onLayout = useCallback(() => {
    if (onShow) moved();
  }, [onShow, moved]);

  return { ref, onLayout };
}
