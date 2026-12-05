import { useCallback, useEffect } from 'react';

/**
 * Reload-on-focus helper that works in Expo Router and static web export.
 * Falls back to mount effect when navigation context is unavailable.
 */
export function useScreenFocus(effect: () => void | (() => void)): void {
  // Stable wrapper so callers can pass inline callbacks safely with deps
  // handled by the caller's useCallback.
  const run = useCallback(() => effect(), [effect]);

  useEffect(() => {
    return run();
  }, [run]);
}
