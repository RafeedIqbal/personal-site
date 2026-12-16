// Original artwork for Fluid's 1990s and Y2K themes. Render directly to the
// same three local sizes as photographs. No remote fonts, scripts or images.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const root = "public/fluid/v1";
const TAU = 2 * Math.PI;
type RGB = number[];
const rgb = (hex: string): RGB => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: RGB, b: RGB, t: number) => a.map((c, i) => c + (b[i] - c) * Math.min(1, Math.max(t, 0)));
function gradient(stops: string[]) {
  const colors = stops.map(rgb);
  return (value: number) => {
    const i = Math.max(0, Math.min(1, value)) * (stops.length - 1);
    return mix(colors[Math.floor(i)], colors[Math.ceil(i)], i % 1);
  };
}
let seed = 14727;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

async function render(name: string, data: Buffer, width: number, height: number, pixel = false) {
  for (const size of [240, 560, 1280]) {
    await mkdir(root + "/" + size, { recursive: true });
    await sharp(data, { raw: { width, height, channels: 4 } })
      .resize({ width: size, kernel: pixel ? "nearest" : "lanczos3" })
      .webp(pixel ? { lossless: true } : { quality: 91, alphaQuality: 100 })
      .toFile(root + "/" + size + "/" + name + ".webp");
  }
}

async function nightwave() {
  const width = 320,
    height = 208;
  const data = Buffer.alloc(width * height * 4);
  const dot = (x: number, y: number, color: RGB) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    data.set([...color, 255], (y * width + x) * 4);
  };
  const line = (x: number, y: number, w: number, c: RGB) => {
    for (let j = 0; j < w; j++) dot(x + j, y, c);
  };
  const sky = gradient(["090f38", "232669", "7041a2", "dc638f", "ff9961", "fff3b6"]);
  const violet = rgb("7c63cb"),
    blush = rgb("ff97b3"),
    milky = rgb("fff5c5"),
    ice = rgb("96dcff");
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const edge = Math.abs(x / width - 0.5);
      const t = y / 146 - edge * edge * 0.31 + (x % 2 === y % 2 ? 0.006 : -0.006);
      dot(x, y, sky(Math.floor(t * 48) / 48));
    }
  // An uneven band of stardust with a handful of large four-point stars.
  for (let i = 0; i < 380; i++) {
    const x = random() * width,
      y = random() ** 1.65 * 93;
    dot(x, y, mix(sky(y / 146), i % 4 ? milky : ice, random() * 0.9));
    if (i % 23 === 0)
      for (let d = -3; d <= 3; d++) {
        dot(x, y + d, mix(sky(y / 146), milky, 1 - Math.abs(d) / 4));
        if (Math.abs(d) < 3) dot(x + d, y, mix(sky(y / 146), ice, 1 - Math.abs(d) / 3));
      }
  }
  const cx = 182,
    cy = 77,
    r = 59;
  // Saturn and two thin rings, painted back-to-front.
  const ring = (front: boolean) => {
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const dx = x - cx,
          dy = y - cy;
        const a = dx * 0.941 - dy * 0.338,
          b = dx * 0.338 + dy * 0.941;
        const radial = Math.hypot(a, b * 5.7);
        if (b > 0 !== front) continue;
        if (radial > 72 && radial < 108)
          dot(
            x,
            y,
            radial < 76 ? blush : radial < 80 ? violet : radial < 95 ? milky : radial < 103 ? blush : ice,
          );
        if (radial > 114 && radial < 118) dot(x, y, milky);
      }
  };
  ring(false);
  const planet = gradient(["fff9b4", "ffc877", "fa8881", "e85a8b", "b53787", "702b80"]);
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const radius = Math.hypot(x, y) / r;
      if (radius > 1) continue;
      const z = Math.sqrt(1 - radius ** 2);
      const band = Math.floor((y * 0.94 + x * 0.338 + 9 * z + 64) / 4) / 32;
      const t = band * 0.8 + 0.27 * (1 - z) + x / 360 + Math.sin(50 * band) * 0.041;
      const half = x % 2 === y % 2;
      const color = planet(Math.round(t * 14 + (half ? 0.21 : 0)) / 14);
      dot(cx + x, cy + y, radius > 0.98 ? milky : color);
    }
  ring(true);
  for (let i = 0; i < 70; i++) {
    const x = random() * width,
      y = 87 + random() * 46;
    line(x, y, 2 + random() * 29, mix(sky(y / 146), i % 2 ? blush : milky, 0.48));
  }
  const water = gradient(["f8a977", "a95799", "303475", "111033"]);
  for (let y = 143; y < height; y++) {
    line(0, y, width, water((y - 143) / 67));
    for (let j = 0; j < 26; j++) {
      const x = random() * width;
      const reflection = Math.abs(x - cx) < random() ** 2 * 64;
      line(
        x,
        y,
        random() * (reflection ? 20 : 12),
        mix(
          water((y - 143) / 65),
          reflection ? milky : j % 2 ? blush : violet,
          reflection ? 0.8 : random() * 0.58,
        ),
      );
    }
  }
  for (const [layer, color] of ["67397d", "382969", "201847", "100f31"].entries()) {
    let ridge = 0;
    for (let x = 0; x < width; x++) {
      ridge = ridge * 0.91 + random() * 2.5 - 1.25;
      const dist = Math.abs(x - 162) / 158;
      const horizon = 143 + layer * 7;
      const h = Math.round(
        46 * dist + ridge + 7 * Math.cos(x / 10 + layer * 4) + 11 * Math.sin(x / 31 - layer) - layer * 10,
      );
      const start = horizon - h;
      if (h < 2) continue;
      const rock = rgb(color);
      for (let y = start; y < horizon + 1; y++) dot(x, y, rock);
      if (layer === 0 && x % 7 < 4) dot(x, start, blush);
      if (layer > 1 && random() > 0.28) pine(x, start, 2 + random() * 15, rock);
      if (layer === 3) line(x, horizon + 1, random() * 12, rock);
    }
  }
  function pine(x: number, y: number, h: number, c: RGB) {
    for (let j = 0; j < h; j++) {
      let half = Math.floor((j / 6) * (1 - 0.33 * Math.sin(j * 0.87)));
      if (j > h * 0.88) half = 0;
      line(x - half, y - h + j + 1, half * 2 + 1, c);
    }
  }
  // A radio tower, cross bracing, guy wires and two red signal lights.
  const ink = rgb("090c26");
  for (let i = 0; i < 94; i++) {
    const half = Math.round(i / 13);
    dot(61 - half, 64 + i, ink);
    dot(61 + half, 64 + i, ink);
    dot(61 + (i % 18 < 9 ? (i % 9) / 4.5 - 1 : 1 - (i % 9) / 4.5) * half, 64 + i, ink);
    if (!(i % 9)) line(61 - half, 64 + i, half * 2 + 1, ink);
    if (i < 77) {
      dot(61 - i * 0.63, 81 + i, ink);
      dot(61 + i * 0.63, 81 + i, ink);
    }
  }
  for (const y of [63, 88, 113]) {
    line(59, y, 5, rgb("ff4266"));
    line(60, y - 1, 3, blush);
    dot(61, y, milky);
  }
  for (let x = 0; x < width; x++) {
    const top = 193 + 6 * Math.sin(x / 26) - Math.pow((x - 166) / 160, 4) * 32;
    for (let y = Math.round(top); y < height; y++) dot(x, y, ink);
    if (random() < 0.27) pine(x, top, 4 + Math.pow((x - 166) / 159, 2) * random() * 80, ink);
  }
  await render("nightwave", data, width, height, true);
}

async function disc() {
  const n = 1640;
  const data = Buffer.alloc(n * n * 4);
  const spectrum = gradient([
    "ffd1ef",
    "eab8ff",
    "979fff",
    "9fdfff",
    "96fff4",
    "dbffd0",
    "fff9bd",
    "ffad92",
    "ff8ea9",
    "ffd1ef",
  ]);
  const silver = gradient([
    "615f87",
    "ebeeff",
    "c9d6fa",
    "8384b2",
    "f9fbff",
    "9097bd",
    "d6e5ff",
    "666789",
    "ffffff",
    "8388a4",
    "615f87",
  ]);
  const white = rgb("ffffff"),
    violet = rgb("373351"),
    sky = rgb("b4ccff");
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (x - n / 2) / (n * 0.482),
        b = (y - n / 2) / (n * 0.482);
      const r = Math.hypot(a, b);
      if (r > 1 || r < 0.126) continue;
      const turn = (Math.atan2(b, a) + Math.PI) / TAU;
      const light = (turn + 0.04) % 1;
      const radial = Math.cos((light + 0.03) * TAU * 2);
      const arcs = Math.pow(Math.abs(Math.sin(2 * (light + 0.13) * TAU)), 9);
      const flare = Math.pow(Math.abs(Math.sin(2 * (light + 0.11) * TAU)), 90);
      const grooved = Math.sin(r * 1560) * 0.026 + random() * 0.046;
      const base = silver(light);
      let color = mix(mix(base, sky, 0.2), violet, 0.32 + 0.28 * radial);
      color = mix(color, spectrum((light * 5 + 0.7 + r * 0.14) % 1), 0.12 + arcs * 0.88);
      color = mix(color, white, 0.12 + flare * 0.7 + grooved);
      if (r > 0.935) color = mix(base, white, 0.18 + Math.sin(r * 320) * 0.15);
      if (r > 0.968) color = mix(silver((1 - light + 0.3) % 1), violet, 0.1);
      if (r > 0.983) color = mix(silver(light), white, 0.06);
      if (r > 0.993) color = mix(violet, base, 0.42);
      if (Math.abs(r - 0.95) < 0.002 || Math.abs(r - 0.982) < 0.002) color = white;
      if (r < 0.392) color = mix(color, violet, 0.18);
      if (r < 0.35) color = mix(base, white, 0.48);
      let alpha = 255;
      if (r < 0.3) {
        color = mix(violet, base, 0.86);
        alpha = 160;
        if (r > 0.286 || r < 0.155) {
          color = mix(violet, base, (Math.sin(r * 380) + 1) / 2);
          alpha = 235;
        }
        if (Math.abs(r - 0.252) < 0.005) {
          color = white;
          alpha = 225;
        }
      }
      if (Math.abs(r - 0.35) < 0.002 || r < 0.129) color = violet;
      data.set([...color, alpha], (y * n + x) * 4);
    }
  await render("disc", data, n, n);
}

await nightwave();
await disc();
