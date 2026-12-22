/** v2 — a three-part stage bar for one person (todo / doing / done). Numbers are always shown beside it. */
export default function StackedBar({ todo = 0, doing = 0, done = 0, label }) {
  const total = todo + doing + done;
  const width = (value) => (total ? `${(value / total) * 100}%` : '0%');
  return (
    <span className="stackbar" role="img" aria-label={label} title={label}>
      {todo > 0 && <span className="stackbar__seg stackbar__seg--todo" style={{ width: width(todo) }} />}
      {doing > 0 && <span className="stackbar__seg stackbar__seg--doing" style={{ width: width(doing) }} />}
      {done > 0 && <span className="stackbar__seg stackbar__seg--done" style={{ width: width(done) }} />}
      {total === 0 && <span className="stackbar__empty" />}
    </span>
  );
}
