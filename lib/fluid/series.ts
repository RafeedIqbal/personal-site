// Geometry and statistics are independent of appearance. The same numbers
// drive the graphic, the selectable legend and the text representation.
export const sum = (items: number[]) => items.reduce((n, v) => n + v, 0);
export const extent = (items: number[]) => {
  const low = Math.min(...items),
    high = Math.max(...items);
  return { low, high, position: (n: number) => (high === low ? 0.5 : (n - low) / (high - low)) };
};

export function quartiles(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return [];
  return [0, 0.25, 0.5, 0.75, 1].map((p) => {
    const rank = (sorted.length - 1) * p;
    const n = Math.floor(rank);
    return sorted[n] + (rank - n) * ((sorted[n + 1] ?? sorted[n]) - sorted[n]);
  });
}

export function bins(values: number[], count: number) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [];
  const { low, high } = extent(finite);
  const size = low === high || !Number.isFinite(count) ? 1 : Math.min(512, Math.max(1, Math.floor(count)));
  const width = (high - low) / size;
  // The upper edge is exclusive except in the last bin.
  // Stabilise decimal edges (e.g. 0.1 + 0.2) before comparison. For
  // tightly spaced numbers, preserve the original machine precision.
  const edge = (i: number) => {
    const x = low + width * i;
    const tidy = Number(x.toPrecision(14));
    return Math.abs(tidy - x) < width * 1e-8 ? tidy : x;
  };
  const ranges = Array.from({ length: size }, (_, i) => ({
    from: i === 0 ? low : edge(i),
    to: i === size - 1 ? high : edge(i + 1),
    count: 0,
  }));
  for (const v of finite) {
    const bin = ranges.find((r) => v < r.to) ?? ranges.at(-1)!;
    bin.count++;
  }
  return ranges;
}

export function units100(counts: number[]) {
  const weights = counts.map((n) => Math.max(0, n));
  const total = sum(weights);
  if (!total) return [];
  const exact = weights.map((n) => (100 * n) / total);
  const amounts = exact.map(Math.floor);
  const remainders = exact
    .map((n, i) => ({ i, decimal: n - amounts[i] }))
    .sort((a, b) => b.decimal - a.decimal);
  for (const { i } of remainders.slice(0, 100 - sum(amounts))) amounts[i]++;
  return amounts.flatMap((n, i) => Array<number>(n).fill(i));
}
type Box = { x: number; y: number; w: number; h: number };
export function tileAreas(weights: number[], width: number, height: number, mode: number) {
  const boxes: (Box & { id: number })[] = [];
  const split = (ids: number[], { x, y, w, h }: Box) => {
    if (!ids.length) return;
    if (ids.length === 1) {
      boxes.push({ id: ids[0], x, y, w, h });
      return;
    }
    const total = sum(ids.map((i) => weights[i]));
    const across = mode === 0 ? w >= h : mode === 2;
    let at = 1,
      first = weights[ids[0]];
    if (mode === 0) {
      while (at < ids.length - 1 && first < total / 2) {
        first += weights[ids[at++]];
      }
    }
    const factor = first / total;
    const a = across ? w * factor : w,
      b = across ? h : h * factor;
    split(ids.slice(0, at), { x, y, w: a, h: b });
    split(ids.slice(at), across ? { x: x + a, y, w: w - a, h } : { x, y: y + b, w, h: h - b });
  };
  const ids = weights.map((_, i) => i).filter((i) => weights[i] > 0);
  if (mode === 0) ids.sort((a, b) => weights[b] - weights[a]);
  split(ids, { x: 0, y: 0, w: width, h: height });
  return boxes;
}

// Pack adjacent ribbons against the same source and destination. Even when
// several bands converge, their combined thickness stays proportional.
export function flowBands(data: { from: string; to: string; weight: number }[], height: number) {
  const total = sum(data.map((d) => Math.max(0, d.weight))) || 1;
  const groups = (side: "from" | "to") => [...new Set(data.map((row) => row[side]))];
  const space = 5;
  const left = groups("from"),
    right = groups("to");
  const scale = Math.max(0, height - (Math.max(left.length, right.length) - 1) * space) / total;
  const widths = data.map((row) => Math.max(0, row.weight) * scale);
  function centers(side: "from" | "to", keys: string[]) {
    const positions: number[] = [];
    let y = (height - sum(widths) - (keys.length - 1) * space) / 2;
    for (const key of keys) {
      data.forEach((row, i) => {
        if (row[side] === key) {
          positions[i] = y + widths[i] / 2;
          y += widths[i];
        }
      });
      y += space;
    }
    return positions;
  }
  const a = centers("from", left),
    b = centers("to", right);
  return data.map((_, i) => ({ left: a[i], right: b[i], width: widths[i] }));
}
