/** One consistent icon set: 20 px grid, 1.5 px stroke, round caps. Always decorative (names live in the text beside it). */
const GLYPHS = {
  plus: <path d="M10 4v12M4 10h12" />,
  search: (<><circle cx="9" cy="9" r="5" /><path d="M13 13l4 4" /></>),
  close: <path d="M5 5l10 10M15 5L5 15" />,
  chevron: <path d="M5 8l5 5 5-5" />,
  repeat: (<><path d="M4 10a6 6 0 0 1 10.2-4.2M16 10a6 6 0 0 1-10.2 4.2" /><path d="M14.5 3v3h-3M5.5 17v-3h3" /></>),
  alert: (<><path d="M10 3.5l7 12.5H3z" /><path d="M10 8.5v3.5M10 14.25v.01" /></>),
  trash: <path d="M4.5 6h11M8 6V4h4v2M6 6l.7 10h6.6L14 6" />,
  logout: <path d="M8 4H5v12h3M12 7l3 3-3 3M15 10H8" />,
  docket: <path d="M4 5.5h12M4 10h12M4 14.5h12" />,
  board: (<><rect x="3" y="4" width="4" height="12" rx="1" /><rect x="8" y="4" width="4" height="8" rx="1" /><rect x="13" y="4" width="4" height="10" rx="1" /></>),
  inbox: (<><path d="M3.5 11l2-6.5h9l2 6.5v4.5h-13z" /><path d="M3.5 11h4l.5 1.5h4l.5-1.5h4" /></>),
  report: <path d="M4 16V9M10 16V4M16 16v-5" />,
  filter: <path d="M3.5 5h13M6 10h8M8.5 15h3" />,
};

export default function Icon({ name, size = 16, className }) {
  return (
    <svg
      viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" className={className}
    >
      {GLYPHS[name]}
    </svg>
  );
}
