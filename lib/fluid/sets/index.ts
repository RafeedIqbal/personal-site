import { salesModes } from "../sales/schema.ts";
import { entry } from "./spec.ts";
import { time } from "./time.ts";
import { controls } from "./interface.ts";
import { optics } from "./optics.ts";
import { letters } from "./letters.ts";
import { retail } from "./retail.ts";
import { stories } from "./stories.ts";
import { community } from "./community.ts";
import { travel } from "./travel.ts";
import { plots } from "./plots.ts";
import { playroom } from "./playroom.ts";

import { lab } from "./lab.ts";
import { sound } from "./sound.ts";

export const additions = {
  ...time,
  ...controls,
  ...optics,
  ...letters,
  ...retail,
  ...stories,
  ...community,
  ...travel,
  ...plots,
  ...playroom,
  ...lab,
  ...sound,
  crm: entry(
    "sales",
    "sales CRM",
    "crm|client management|sales pipeline|deal tracker|customer relationship management|sales workspace|revenue workspace|pipeline manager|deal pipeline",
    "A working sales CRM with local sample deals, contacts, live forecasts and follow-ups. Choose overview, pipeline, table, forecast, accounts, followups or calendar. Set the title to the workspace name. No rows.",
    "studio",
    [...salesModes],
  ),
};

export type Addition = keyof typeof additions;
export const isAddition = (name: string): name is Addition => Object.hasOwn(additions, name);

function field<K extends "style" | "modes">(key: K) {
  return Object.fromEntries(Object.entries(additions).map(([name, value]) => [name, value[key]])) as {
    [Name in Addition]: (typeof additions)[Name][K];
  };
}
export const collectionVariants = field("modes");
export const collectionStyles = field("style");
