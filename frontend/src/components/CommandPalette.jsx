import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { filterPalette } from '../domain/commands';
import Icon from './ui/Icon';

/**
 * v2 — Ctrl/⌘-K command palette. One search box over views, actions and tasks; arrow keys move,
 * Enter runs, Escape closes. Built on <dialog> so focus stays inside until it is dismissed.
 */
export default function CommandPalette({ open, items, onClose }) {
  const uid = useId();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const filtered = useMemo(() => filterPalette(items, query), [items, query]);
  const active = filtered.length ? Math.min(activeIndex, filtered.length - 1) : -1;

  function choose(item) {
    if (!item) return;
    onClose();
    item.run();
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex(filtered.length ? (active + 1) % filtered.length : 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(filtered.length ? (active - 1 + filtered.length) % filtered.length : 0);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(Math.max(filtered.length - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(filtered[active]);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog dialog--palette"
      aria-labelledby={`${uid}-title`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}
    >
      <h2 className="sr-only" id={`${uid}-title`}>Command palette</h2>
      <div className="palette__search">
        <Icon name="search" size={18} />
        <input
          ref={inputRef}
          id={`${uid}-input`}
          type="text"
          role="combobox"
          className="palette__input"
          aria-label="Search commands and tasks"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `palette-option-${filtered[active].id}` : undefined}
          placeholder="Jump to a task, switch views or run an action…"
          autoComplete="off"
          spellCheck="false"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
          onKeyDown={onKeyDown}
        />
        <kbd className="palette__esc" aria-hidden="true">Esc</kbd>
      </div>

      {filtered.length === 0 ? (
        <p className="palette__empty" role="status">No matching tasks or commands.</p>
      ) : (
        <ul className="palette__list" id={`${uid}-list`} role="listbox" aria-label="Commands and tasks">
          {filtered.map((item, index) => (
            <li
              key={item.id}
              id={`palette-option-${item.id}`}
              role="option"
              aria-selected={index === active}
              className={`palette__option${index === active ? ' palette__option--active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(item)}
            >
              <span className="palette__label">{item.label}</span>
              {item.hint && <span className="palette__hint">{item.hint}</span>}
              <span className="palette__group">{item.group}</span>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
