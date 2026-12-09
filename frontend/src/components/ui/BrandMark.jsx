import { BRAND } from '../../brand';
import StageGlyph from './StageGlyph';

/** The three stages in a row are the logo: the product's whole idea in one mark. */
export default function BrandMark() {
  return (
    <span className="brand">
      <span className="brand__glyphs" aria-hidden="true">
        <StageGlyph status="To Do" size={14} /><StageGlyph status="In Progress" size={14} /><StageGlyph status="Done" size={14} />
      </span>
      <span className="brand__name">{BRAND.name}</span>
    </span>
  );
}
