export default function Skeleton({ rows = 5, label = 'Loading' }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => <div key={index} className="skeleton__row" />)}
    </div>
  );
}
