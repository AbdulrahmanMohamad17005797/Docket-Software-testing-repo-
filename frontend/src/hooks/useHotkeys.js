import { useEffect, useRef } from 'react';

const FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Single-key shortcuts, e.g. { '/': focusSearch, Escape: closeTask }.
 * Ignored while the user is typing; Escape inside a field just leaves the field.
 */
export function useHotkeys(bindings) {
  const latest = useRef(bindings);
  useEffect(() => {
    latest.current = bindings;
  });

  useEffect(() => {
    function onKeyDown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.isContentEditable || FIELD_TAGS.has(target.tagName));
      if (typing) {
        if (event.key === 'Escape') target.blur();
        return;
      }
      const handler = latest.current[event.key];
      if (handler) handler(event);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
