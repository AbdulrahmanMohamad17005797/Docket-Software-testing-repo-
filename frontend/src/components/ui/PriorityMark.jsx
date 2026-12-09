import { PRIORITY } from '../../domain/stages';

const BARS = [{ x: 1.5, h: 5 }, { x: 6, h: 8.5 }, { x: 10.5, h: 12 }];

/** Three ascending bars + the word. Priority is shape and text, never a colour that could be confused with a stage. */
export default function PriorityMark({ priority, showLabel = true }) {
  const info = PRIORITY[priority] ?? PRIORITY.medium;
  return (
    <span className="priority">
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false">
        {BARS.map((bar, index) => (
          <rect
            key={bar.x} x={bar.x} y={13 - bar.h} width="3" height={bar.h} rx="0.5"
            fill={index < info.level ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1" opacity={index < info.level ? 1 : 0.4}
          />
        ))}
      </svg>
      {showLabel ? <span>{info.label}</span> : <span className="sr-only">{info.label} priority</span>}
    </span>
  );
}
