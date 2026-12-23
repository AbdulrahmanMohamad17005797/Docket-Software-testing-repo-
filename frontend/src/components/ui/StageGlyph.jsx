import { STAGE } from '../../domain/stages';

/** Empty, half-filled, filled: the product's signature mark. Decorative; the stage word is always shown or announced nearby. */
export default function StageGlyph({ status, size = 18 }) {
  const slug = STAGE[status]?.slug ?? 'todo';
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} className={`stage-glyph stage-glyph--${slug}`} aria-hidden="true" focusable="false">
      {slug === 'done' ? (
        <>
          <circle cx="10" cy="10" r="7.25" fill="currentColor" />
          <path d="M6.6 10.2l2.4 2.4 4.5-5" fill="none" stroke="var(--bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          {slug === 'doing' && <path d="M10 2.75a7.25 7.25 0 0 0 0 14.5z" fill="currentColor" />}
        </>
      )}
    </svg>
  );
}
