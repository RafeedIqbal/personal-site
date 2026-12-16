type Row = { title: string; rowId?: string };
// All row-based sections participate, including those added by new catalogs.
export const tracksRows = (part: { items: readonly Row[] }) => part.items.length > 0;
// A legacy editor can insert an unkeyed item in front of row r1.
// Reserve every explicit identifier before assigning positional fallbacks.
export function sourceIds(items: readonly Row[]) {
  const assigned = new Set(items.map((item) => item.rowId));
  let next = 1;
  return items.map((item) => {
    if (item.rowId) return item.rowId;
    while (assigned.has("r" + next)) next++;
    return "r" + next++;
  });
}

// Private values belong to the same source row through sorting, insertion
// and view changes. Occurrence separates repeated labels. Escape punctuation
// and Unicode for keyboard focus selectors and aria-controls in a workspace.
export function rowKeys(items: readonly Row[]) {
  const seen = new Map<string, number>();
  return items.map(({ title }) => {
    const name = title.trim().normalize().toLowerCase();
    const occurrence = seen.get(name) ?? 0;
    seen.set(name, occurrence + 1);
    const stem = name.replace(/[^a-z0-9]/gu, (c) => "_" + c.codePointAt(0)!.toString(36) + "_");
    return "row-" + stem + "-" + occurrence;
  });
}

export type RowMap = { labels: string[]; keys: string[]; sources: string[] };

// A text edit in the inspector is one-to-one, even when two titles trade
// places. A generated edit may reorder, insert or replace rows. Never
// transfer private work to a new row just because the index is the same.
export function mapRows(
  items: readonly Row[],
  revision: number,
  previous?: RowMap,
  sameOrder = false,
): RowMap {
  const labels = rowKeys(items);
  const sources = sourceIds(items);
  if (previous && labels.length === previous.labels.length) {
    if (labels.every((name, i) => name === previous.labels[i] && sources[i] === previous.sources[i]))
      return previous;
    if (sameOrder) return { labels, keys: previous.keys, sources };
  }
  const priorLabels = new Map(previous?.labels.map((name, i) => [name, previous.keys[i]]));
  const priorIds = new Map(previous?.sources.map((id, i) => [id, previous.keys[i]]));
  // A replacement supplied by an older editor may have no IDs. A duplicate
  // label must not steal a key already claimed by an identified row.
  const claimed = new Set(items.flatMap((row) => (row.rowId ? [priorIds.get(row.rowId)] : [])));
  const keys = items.map((row, i) => {
    const old = row.rowId ? priorIds.get(row.rowId) : priorLabels.get(labels[i]);
    if (old && (row.rowId || !claimed.has(old))) return old;
    return "item-" + revision + "-" + i;
  });
  return { labels, keys, sources };
}

// Only the server assigns new IDs to model-created rows. The model has
// compact one-based references into this section of the submitted design.
// Refuse an ambiguous mapping rather than attaching private work twice.
export function linkRows(previous: Row[], next: Row[], sources?: string, rename = false) {
  const names = rowKeys(previous);
  const indices =
    sources === undefined
      ? rowKeys(next).map((label) => names.indexOf(label))
      : sources.split(",").map((ref) => (/^(?:0|[1-9]\d?)$/.test(ref.trim()) ? Number(ref) - 1 : NaN));
  const used = indices.filter((i) => i >= 0);
  if (
    indices.length !== next.length ||
    new Set(used).size !== used.length ||
    indices.some((i) => !Number.isInteger(i) || i >= previous.length)
  )
    return false;
  if (
    sources === undefined &&
    rename &&
    indices.length === previous.length &&
    used.length + 1 === previous.length
  ) {
    indices[indices.indexOf(-1)] = previous.findIndex((_, i) => !used.includes(i));
  }
  const ids = sourceIds(previous);
  for (const [i, index] of indices.entries()) {
    next[i].rowId = index < 0 ? "r" + crypto.randomUUID().replaceAll("-", "").slice(0, 16) : ids[index];
  }
  return true;
}
