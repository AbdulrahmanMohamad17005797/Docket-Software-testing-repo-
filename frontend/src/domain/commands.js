/**
 * v2 — command palette matching (pure). A query is split into words and every word must appear
 * somewhere in the item's label, group, hint or keywords (case-insensitive). Empty query = everything.
 */
export function filterPalette(items, query) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return items;
  return items.filter((item) => {
    const haystack = [item.label, item.group, item.hint, ...(item.keywords ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}
