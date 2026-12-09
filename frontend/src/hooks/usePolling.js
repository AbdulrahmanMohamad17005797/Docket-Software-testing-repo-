import { useEffect, useRef } from 'react';

/** Calls `callback` every `intervalMs` while the component is mounted (always the latest callback). */
export function usePolling(callback, intervalMs) {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => {
    const timer = setInterval(() => latest.current(), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
}
