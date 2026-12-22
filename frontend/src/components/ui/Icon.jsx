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
  link: (<><path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.1-2.1a3 3 0 0 0-4.2-4.2l-1 1" /><path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.1 2.1a3 3 0 0 0 4.2 4.2l1-1" /></>),
  copy: (<><rect x="7" y="7" width="9" height="9" rx="1" /><path d="M13 7V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2" /></>),
  undo: (<><path d="M7 8H3V4" /><path d="M3.5 8a7 7 0 1 1 1.8 6.7" /></>),
  command: (<><path d="M8 8h4v4H8z" /><path d="M8 8H6.5a1.5 1.5 0 1 1 1.5-1.5zM12 8V6.5A1.5 1.5 0 1 1 13.5 8zM12 12h1.5a1.5 1.5 0 1 1-1.5 1.5zM8 12v1.5A1.5 1.5 0 1 1 6.5 12z" /></>),
  focus: (<><circle cx="10" cy="10" r="6.5" /><circle cx="10" cy="10" r="2.5" /></>),
  workload: (<><path d="M4 16v-5M10 16V7M16 16v-8" /><path d="M3 16h14" /></>),
  share: (<><circle cx="15" cy="5" r="2" /><circle cx="5" cy="10" r="2" /><circle cx="15" cy="15" r="2" /><path d="M6.8 9l6.4-3M6.8 11l6.4 3" /></>),
  history: (<><path d="M4 10a6 6 0 1 0 1.7-4.2" /><path d="M4 4v3h3M10 7v3l2 1.5" /></>),
  check: <path d="M4 10.5l4 4 8-9" />,
  clock: (<><circle cx="10" cy="10" r="6.5" /><path d="M10 6.5V10l2.5 1.5" /></>),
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
