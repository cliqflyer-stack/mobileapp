import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Easing, withTiming } from 'react-native-reanimated';
import type { AiSwipeDownAreaProps } from './AiSwipeDownArea';
import { aiTransitionMotion } from '../../theme';

const { swipeSlop, swipeCloseShare, swipeCloseVelocity, swipeSettle, easing } = aiTransitionMotion;

interface Drag {
  x: number;
  y: number;
  lastY: number;
  lastTime: number;
  /** Points per second, downward positive. */
  velocity: number;
  active: boolean;
}

/** True when something between the touched element and the sheet is scrolled away from its top. */
function isScrolledDown(target: HTMLElement | null, root: HTMLElement): boolean {
  for (let el = target; el && el !== root; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Web version of the pull-down-to-go-back area, built on touch and mouse events: the browser keeps
 * scrolling the list as usual, and only a downward drag that starts at the top moves the sheet.
 * `headerHeight` is not needed here, the header has nothing scrolled above it. The screen runs the
 * closing animation, so `onClosed` is not needed either.
 */
export const AiSwipeDownArea: React.FC<AiSwipeDownAreaProps> = (props) => {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  // The listeners are attached once and always read the newest props.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return;
    let drag: Drag | null = null;

    const start = (x: number, y: number, target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      const typing = element?.tagName === 'INPUT' || element?.tagName === 'TEXTAREA';
      // Not while the opening or closing animation is still running, and not from a scrolled list.
      if (typing || latest.current.progress.value < 0.999 || isScrolledDown(element, node)) return;
      drag = { x, y, lastY: y, lastTime: Date.now(), velocity: 0, active: false };
    };

    const move = (x: number, y: number, event: Event) => {
      if (!drag) return;
      const dx = x - drag.x;
      const dy = y - drag.y;
      if (!drag.active) {
        const sideways = Math.abs(dx) > Math.abs(dy);
        if (dy < -swipeSlop / 2 || (sideways && Math.abs(dx) > swipeSlop)) {
          drag = null;
          return;
        }
        // Claim the touch on its first downward move, before the browser starts to scroll with it.
        if (dy > 0 && !sideways && event.cancelable) event.preventDefault();
        if (dy < swipeSlop) return;
        drag.active = true;
        node.style.userSelect = 'none';
        window.getSelection()?.removeAllRanges();
      }
      if (event.cancelable) event.preventDefault();
      const now = Date.now();
      if (now > drag.lastTime) {
        drag.velocity = ((y - drag.lastY) / (now - drag.lastTime)) * 1000;
        drag.lastY = y;
        drag.lastTime = now;
      }
      const { follow, progress, travel } = latest.current;
      if (follow) progress.value = 1 - Math.max(0, dy) / travel.value;
    };

    /** A mouse drag that ends on a button must not press it. */
    const swallowClick = () => {
      const stop = (event: Event) => {
        event.stopPropagation();
        event.preventDefault();
      };
      node.addEventListener('click', stop, true);
      setTimeout(() => node.removeEventListener('click', stop, true), 0);
    };

    const end = (y: number, canceled: boolean) => {
      const current = drag;
      drag = null;
      if (!current?.active) return;
      node.style.userSelect = '';
      const { follow, progress, travel, onClose } = latest.current;
      const dy = y - current.y;
      const far = dy > travel.value * swipeCloseShare;
      const flung = current.velocity > swipeCloseVelocity && dy > swipeSlop;
      if (!canceled && (far || flung)) {
        onClose(false);
      } else if (follow) {
        progress.value = withTiming(1, { duration: swipeSettle, easing: Easing.bezier(...easing) });
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY, e.target);
      else end(drag?.y ?? 0, true);
    };
    const onTouchMove = (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY, e);
    const onTouchEnd = (e: TouchEvent) => end(e.changedTouches[0].clientY, false);
    const onTouchCancel = (e: TouchEvent) => end(e.changedTouches[0].clientY, true);

    const onMouseMove = (e: MouseEvent) => move(e.clientX, e.clientY, e);
    const onMouseUp = (e: MouseEvent) => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (drag?.active) swallowClick();
      end(e.clientY, false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      start(e.clientX, e.clientY, e.target);
      if (!drag) return;
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    node.addEventListener('touchstart', onTouchStart, { passive: true });
    node.addEventListener('touchmove', onTouchMove, { passive: false });
    node.addEventListener('touchend', onTouchEnd);
    node.addEventListener('touchcancel', onTouchCancel);
    node.addEventListener('mousedown', onMouseDown);
    return () => {
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
      node.removeEventListener('touchcancel', onTouchCancel);
      node.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  return (
    <View ref={ref} style={styles.fill}>
      {props.children}
    </View>
  );
};

/** The browser already scrolls; the area reads the scroll position from the page itself. */
export const AiSwipeDownScrollView = ScrollView;

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
