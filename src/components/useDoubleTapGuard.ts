import { MouseEvent, useEffect, useRef } from 'react';

/** A double tap must not also press the button that takes the first one's place. */
const DOUBLE_TAP_MS = 400;

/**
 * Returns a function that runs a button's action, unless the tap follows another one too closely.
 * Each group of buttons that appears together needs its own: whatever brought them on screen counts
 * as a tap too.
 */
export function useDoubleTapGuard() {
  const lastPress = useRef(-Infinity);
  // Same clock as event.timeStamp
  useEffect(() => {
    lastPress.current = performance.now();
  }, []);

  return function press(event: MouseEvent, action: () => void) {
    if (event.timeStamp - lastPress.current < DOUBLE_TAP_MS) return;
    lastPress.current = event.timeStamp;
    action();
  };
}
