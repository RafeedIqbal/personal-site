// Clockwise degrees from north on the SVG plane.
export function polar(degrees: number, radius: number, x = 150, y = 150) {
  const a = (degrees * Math.PI) / 180;
  return { x: x + Math.sin(a) * radius, y: y - Math.cos(a) * radius };
}
export const pair = ({ x, y }: { x: number; y: number }) => x + "," + y;
export const point = (degrees: number, radius: number, x = 150, y = 150) =>
  pair(polar(degrees, radius, x, y));
export const sweep = (from: number, to: number, r: number, x = 150, y = 150) =>
  "M" +
  point(from, r, x, y) +
  " A" +
  r +
  " " +
  r +
  " 0 " +
  (to - from > 180 ? 1 : 0) +
  " 1 " +
  point(to, r, x, y);
export const spread = (i: number, count: number, space: number) =>
  count < 2 ? space / 2 : (space * i) / (count - 1);
