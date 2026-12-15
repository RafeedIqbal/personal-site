import { Activity, useState, type ComponentType } from "react";
import { lab } from "@/lib/fluid/sets/lab";
import type { Props } from "../extra/common";
import { Bezier, Fractal, Lissajous, PolarRose, Spirograph } from "./LabCurves";
import { Attractor, Halftone, Kaleidoscope, Moire, Ripples } from "./LabFields";
import type { View } from "./LabKit";
import { PixelArt, Symmetry } from "./LabPaint";
import { Wireform } from "./LabSolids";
import { Tessellation, Voronoi } from "./LabTiles";
import { Loom } from "./LabWeave";
import "./Lab.css";

type LabKind = keyof typeof lab;
const devices: Record<LabKind, ComponentType<View>> = {
  spirograph: Spirograph,
  kaleidoscope: Kaleidoscope,
  attractor: Attractor,
  moire: Moire,
  symmetry: Symmetry,
  pixelart: PixelArt,
  bezier: Bezier,
  halftone: Halftone,
  ripples: Ripples,
  voronoi: Voronoi,
  wireform: Wireform,
  fractal: Fractal,
  lissajous: Lissajous,
  polarrose: PolarRose,
  tessellation: Tessellation,
  loom: Loom,
};
// Most devices redraw the same work with new parameters. These studios
// also offer different tools with independent documents. Keep only tools
// the visitor has opened, disconnecting their effects when out of view.
const studios = new Set<LabKind>([
  "attractor",
  "bezier",
  "ripples",
  "voronoi",
  "wireform",
  "fractal",
  "lissajous",
  "tessellation",
  "loom",
]);
function surface(kind: LabKind, mode: string) {
  if (kind === "attractor" && mode !== "strange") return "swarm";
  if (kind === "ripples" && mode !== "pond") return "tank";
  return mode;
}
function Studio({ kind, mode, ...props }: View & { kind: LabKind }) {
  const Device = devices[kind];
  const active = surface(kind, mode);
  const [opened, remember] = useState(() => new Map([[active, mode]]));
  if (opened.get(active) !== mode) remember(new Map(opened).set(active, mode));
  return Array.from(opened, ([id, view]) => (
    <Activity key={id} mode={active === id ? "visible" : "hidden"}>
      <Device {...props} mode={view} />
    </Activity>
  ));
}

export default function Lab(props: Props) {
  const kind = props.part.kind as string;
  if (!Object.hasOwn(devices, kind)) return null;
  const name = kind as LabKind;
  const Device = devices[name];
  const modes: readonly string[] = lab[name].modes;
  const variant = props.part.settings.variant;
  const mode = variant && modes.includes(variant) ? variant : modes[0];
  if (studios.has(name)) return <Studio {...props} key={name} kind={name} mode={mode} />;
  return <Device {...props} mode={mode} />;
}
