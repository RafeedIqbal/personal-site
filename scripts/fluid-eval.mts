// Explicit, opt-in live smoke test. Runs outside CI. Never print headers, errors from SDKs or environment.
import { isDeepStrictEqual } from "node:util";
import { mkdir, writeFile } from "node:fs/promises";
import { insert, start } from "../lib/fluid/catalog.ts";
import { prepare } from "../lib/fluid/server/compose.ts";
import {
  price,
  requestModel,
  modelIds,
  TemporaryFailure,
  type Provider,
  type Usage,
} from "../lib/fluid/server/providers.ts";
import { type Design, FluidError } from "../lib/fluid/design.ts";

if (!process.argv.includes("--live")) throw Error("Include --live to use real provider credits.");
const base = start("Independent Radio", "studio");
insert(base, "navbar");
insert(base, "hero", { title: "After dark", text: "College radio on 90.1 FM" });
insert(base, "guestbook");
const scenarios: [string, string, Design | null, string[]][] = [
  [
    "radio",
    "Give me a ’90s college radio fan site with show artwork and a guestbook.",
    null,
    ["hero", "guestbook"],
  ],
  ["coast", "Make a calm editorial portfolio for a coastal photographer.", null, ["gallery"]],
  ["data", "Build a compact dashboard of my listening habits with sample data.", null, ["dashboard"]],
  [
    "edit",
    "Rewrite just the hero text as a haiku about a late-night DJ. Keep the title.",
    base,
    ["navbar", "guestbook", "hero"],
  ],
  [
    "restyle",
    "Give the whole site a 1990s look without changing the content or sections.",
    base,
    ["navbar", "guestbook", "hero"],
  ],
  ["record", "Make a record shop with a gritty photocopied zine feel.", null, []],
  [
    "architecture",
    "Give my architecture studio a minimal site with numbered project links.",
    null,
    ["navbar"],
  ],
  ["festival", "Design a loud summer festival poster that doubles as a schedule.", null, ["schedule"]],
  ["kitchen", "Build a warm handwritten recipe book I can search.", null, []],
  ["journal", "Turn this into a quiet independent literary journal.", base, []],
  [
    "unfamiliar",
    "A Bauhaus-inspired open day for a ceramics kiln in Kyoto. Give the workshops real names and a two-day timetable.",
    null,
    ["schedule"],
  ],
];
const keys = {
  CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
  CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
  JEV_API_KEY: process.env.JEV_API_KEY,
};
const dir = "output/fluid/eval";
await mkdir(dir, { recursive: true });
for (const provider of ["claude", "openai", "jev"] as Provider[]) {
  if (process.env.ONLY && process.env.ONLY !== provider) continue;
  for (const [id, prompt, design, kinds] of scenarios) {
    if (
      (provider === "jev" && id !== "restyle") ||
      (process.env.CASES && !process.env.CASES.split(",").includes(id))
    )
      continue;
    const input = { prompt, design, focus: design ? "hero" : "" };
    const startTime = Date.now();
    let usage: Usage | undefined;
    let raw: unknown;
    const transport: typeof fetch = async (url, init) => {
      const r = await fetch(url, init);
      if (r.ok) {
        const body = await r.clone().json();
        raw = (
          body.output?.flatMap((entry: { content?: unknown[] }) => entry.content ?? []) ?? body.content
        )?.find((chunk: { text?: string }) => chunk.text)?.text;
      } else {
        const err = await r
          .clone()
          .json()
          .catch(() => null);
        console.error(id, provider, r.status, err?.error?.type, err?.error?.code, err?.error?.param);
      }
      return r;
    };
    let result: Design | undefined, error: string | undefined;
    try {
      const { edit } = await requestModel(
        provider,
        keys,
        input,
        prepare(prompt, design, input.focus),
        AbortSignal.timeout(35000),
        (u) => {
          usage = u;
        },
        transport,
      );
      result = edit.design;
      if (!kinds.every((k) => edit.design.parts.some((part) => part.kind === k))) error = "Missing component";
      if (
        id === "record" &&
        !(
          result.theme.style === "xerox" &&
          result.parts.some(
            (p) =>
              ["gallery", "cards"].includes(p.kind) &&
              p.settings.filter &&
              new Set(p.items.map((t) => t.tag)).size > 1 &&
              p.items.some((t) => t.image),
          )
        )
      )
        error = "Missing record selection";
      if (
        id === "architecture" &&
        (!result.parts.some((p) => p.settings.variant === "numbered") ||
          result.parts.filter((p) => p.kind === "article").length < 2)
      )
        error = "Unnumbered navigation";
      if (
        id === "festival" &&
        (result.theme.style !== "poster" ||
          !result.parts.some((p) => p.kind === "schedule" && new Set(p.items.map((t) => t.tag)).size > 1))
      )
        error = "Missed poster style";
      if (id === "kitchen" && !result.parts.some((p) => p.settings.search)) error = "Missing search";
      if (
        id === "journal" &&
        (result.theme.style !== "journal" ||
          result.parts.filter((p) => p.kind === "article" && p.text).length < 2)
      )
        error = "Missed journal style";
      if (
        id === "edit" &&
        (result.parts[1].title !== "After dark" ||
          result.parts[1].text === base.parts[1].text ||
          !isDeepStrictEqual(
            result.parts.filter((p) => p.kind !== "hero"),
            base.parts.filter((p) => p.kind !== "hero"),
          ))
      )
        error = "Target drift";
      if (
        id === "restyle" &&
        (result.theme.style !== "orbital" ||
          JSON.stringify(result.parts.map((p) => p.title)) !== JSON.stringify(base.parts.map((p) => p.title)))
      )
        error = "Restyle drift";
    } catch (e) {
      error =
        e instanceof TemporaryFailure || e instanceof FluidError
          ? e.message
          : e instanceof Error
            ? e.name
            : "Other error";
    }
    const ms = Date.now() - startTime;
    const stats = {
      id,
      model: modelIds[provider],
      ms,
      usage,
      dollars: usage ? price(provider, usage) / 1e9 : undefined,
      error,
    };
    console.log(
      JSON.stringify({ ...stats, style: result?.theme.style, kinds: result?.parts.map((p) => p.kind) }),
    );
    await writeFile(
      dir + "/" + provider + "-" + id + ".json",
      JSON.stringify({ stats, prompt, raw, result }, null, 2),
    );
  }
}
