const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');

/** A monogram from the person's real name (no invented avatars). */
export default function Person({ name }) {
  return (
    <span className="person">
      <span className="monogram" aria-hidden="true">{initials(name)}</span>
      <span>{name}</span>
    </span>
  );
}
