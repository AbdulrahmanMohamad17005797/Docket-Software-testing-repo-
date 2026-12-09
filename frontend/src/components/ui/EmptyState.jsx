/** Says what is empty and offers the next useful action. */
export default function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <h2 className="empty__title">{title}</h2>
      <p className="empty__body">{children}</p>
      {action}
    </div>
  );
}
