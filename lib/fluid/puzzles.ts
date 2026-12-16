// Only give out positions reachable from a solved state.
export const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);
export function switchLights(current: boolean[], pos: number, size = 4) {
  return current.map((on, i) =>
    Math.abs((i % size) - (pos % size)) + Math.abs(Math.floor(i / size) - Math.floor(pos / size)) <= 1
      ? !on
      : on,
  );
}
export function boardFrom(moves: number[]) {
  return moves.reduce((b, n) => switchLights(b, n), Array<boolean>(16).fill(false));
}

export const paths = [
  ["0010000", "1000110", "0010100", "0111101", "0001000", "1101010", "0000010"],
  ["0000100", "0100101", "0110000", "0001101", "1101000", "0000010", "0111100"],
  ["0000110", "1110000", "0001101", "0101000", "0100011", "0111000", "0001110"],
];
export function neighbor(pos: number, delta: number, width: number) {
  const next = pos + delta;
  return next < 0 ||
    next >= width * width ||
    (Math.abs(delta) === 1 && Math.floor(pos / width) !== Math.floor(next / width))
    ? pos
    : next;
}
export function walk(pos: number, delta: number, maze: string[]) {
  const next = neighbor(pos, delta, maze.length);
  return maze.join("")[next] === "0" ? next : pos;
}
export function feedback(guess: number[], secret: number[]) {
  let exact = 0;
  const available = secret.slice();
  let matched = 0;
  guess.forEach((n, i) => {
    if (secret[i] === n) exact++;
    const at = available.indexOf(n);
    if (at >= 0) {
      available.splice(at, 1);
      matched++;
    }
  });
  return { exact, elsewhere: matched - exact };
}

export const pictureGrid = ["01110", "10001", "10101", "10001", "01110"];
export const runs = (s: string) =>
  s
    .split("0")
    .filter(Boolean)
    .map((part) => part.length)
    .join(" ") || "0";
export const latin = [1, 0, 0, 4, 0, 4, 1, 0, 2, 0, 4, 0, 0, 3, 0, 1];
export function conflict(grid: number[], i: number) {
  return grid.some(
    (v, j) =>
      i !== j &&
      v !== 0 &&
      v === grid[i] &&
      (Math.floor(i / 4) === Math.floor(j / 4) ||
        i % 4 === j % 4 ||
        (Math.floor(i / 8) === Math.floor(j / 8) && Math.floor((i % 4) / 2) === Math.floor((j % 4) / 2))),
  );
}
// Each bend joins the open ends in order, clockwise from north.
export const connections = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [0, 2],
  [1, 3],
];
export const pipeGoal = [2, 1, 5, 2, 0, 3, 1, 3, 1, 5, 3, 1, 0, 5, 5, 5];
export function turnPipe(tile: number, n = 1) {
  return tile >= 4 ? 4 + ((tile - 4 + n) % 2) : (tile + n) % 4;
}
export function flow(pipes: number[]) {
  const filled: number[] = [];
  let pos = 0,
    entry = 3;
  while (!filled.includes(pos)) {
    const ends = connections[pipes[pos]];
    if (!ends.includes(entry)) break;
    filled.push(pos);
    const exit = ends[0] === entry ? ends[1] : ends[0];
    if (pos === 15 && exit === 1) return { filled, done: true };
    const next = neighbor(pos, [-4, 1, 4, -1][exit], 4);
    if (next === pos) break;
    pos = next;
    entry = (exit + 2) % 4;
  }
  return { filled, done: false };
}
