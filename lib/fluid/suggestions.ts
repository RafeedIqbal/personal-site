import { suggestionsForCrm } from "./sales/options.ts";
import { darkMode } from "./colors.ts";
import { featureSource } from "./feature.ts";
import { modesFor, currentMode, canShow, modeLabel } from "./modes.ts";
import { assetIds, images, type ImageId } from "./images.ts";
import { subjectImages } from "./subjects.ts";
import { imagePlaces } from "./pictures.ts";
import { heroLayouts, direction, exampleCommand, originalPalettes, styleNames } from "./directions.ts";
import { kinds, single, styles, type Design, type Kind } from "./design.ts";
import { families } from "./palettes.ts";
import { elements, isExtra } from "./elements.ts";
import { termsFor } from "./aliases.ts";
import { trials, viewPrompt } from "./trials.ts";

const partNames: Partial<Record<Kind, string>> = {
  hero: "hero section",
  form: "contact form",
  image: "photo",
  faq: "FAQ section",
  button: "button",
  stats: "statistics",
  tasks: "task list",
  links: "section links",
  cards: "project cards",
  quote: "quote",
  pricing: "pricing table",
  schedule: "event schedule",
  ticker: "announcement bar",
  countdown: "countdown timer",
};
export const labelFor = (key: Kind) => (isExtra(key) ? elements[key].label : (partNames[key] ?? key));
export const addCommand = (key: Kind) => {
  const label = labelFor(key);
  const article =
    /s$/.test(label) && !/(?:ss|us|as)$/.test(label) ? "" : /^(?:[aeio]|FAQ)/.test(label) ? "an " : "a ";
  return "Add " + article + label;
};
export const trialCommand = (kind: Kind) =>
  kind === "crm"
    ? "Try the live demo"
    : kind === "workspace"
      ? "Try the task demo"
      : addCommand(kind).replace(/^Add /, "Open ");
const ideas = [
  ...trials.map(([kind]) => trialCommand(kind)),
  "Build a 90s college radio site with a guestbook and a playlist",
  "Make a minimalist coffee shop with a menu and a reservation picker",
  "Make a dark portfolio with a right-aligned hero and a slideshow",
  "Create a bakery with a pastry menu and opening hours",
  "Build a retro music player with a library of records",
  "Give me a newspaper with a masthead, stories and a pull quote",
  "Build a dashboard with a compact sidebar and interactive charts",
  "Build a shop with a product grid, cart and category filters",
  "Design a tennis club with a scoreboard and match calendar",
  "Create a pet adoption site with profiles and a searchable directory",
  "Make a poster with alternating section alignment",
  "Give me a centered single-page website for my design studio",
  "Design a travel page with a right-aligned hero, centered on mobile",
  "Make a coastal photography portfolio with a filmstrip",
  "Design a neon jazz club with a show schedule and event tickets",
  "Create a cozy cafe with a book club and a reading shelf",
  "Give me a 90s-esque website",
  "Build an interactive dashboard with a donut chart and a heatmap",
  "Design an art deco wedding invitation with an envelope",
  "Make a pixel arcade with a memory game and a scoreboard",
  "Create a fashion lookbook with a product grid",
  "Build a recipe book with search and adjustable portions",
  "Create a Swiss architecture site with numbered projects",
  "Make a travel journal with a route map and photo collage",
  "Design a brutalist portfolio with a bento grid",
  "Build a tiny music studio with a piano and a drum machine",
  "Make a Y2K fan site with a sticker-like photo wall",
  "Create a project dashboard with a kanban board and a focus timer",
  "Design a botanical field guide with an illustrated glossary",
  "Build a cyberpunk developer portfolio with a terminal",
  "Make an art gallery with a before and after slider",
  "Create a colorful summer festival poster with a timetable",
  "Make a stationery shop with a product configurator",
  "Design a quiet literary journal with a bookshelf",
  "Give me a vaporwave radio page",
  "Create a print studio with a type specimen and color palette",
];
export type Suggestion = {
  text: string;
  type: "element" | "theme" | "idea" | "edit" | "image";
  image?: ImageId;
  colors?: readonly string[];
  style?: Design["theme"]["style"];
};
const allElements = kinds.map((k) => ({
  key: k,
  text: addCommand(k),
  type: "element" as const,
  terms: [...new Set([labelFor(k), k, ...termsFor(k)])],
}));
const themes = styles.map((k) => ({
  key: k,
  style: k,
  text: "Use the " + styleNames[k] + " theme",
  type: "theme" as const,
  colors: (direction(k)?.palette ?? originalPalettes[k as keyof typeof originalPalettes]).slice(
    0,
    3,
  ) as string[],
}));
const normalize = (s: string) => s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
const base = (s: string) =>
  s
    .replace(/^(?:i (?:want|would like) (?:to )?)?/, "")
    .replace(
      /^(?:please )?(?:add|insert|include|create|give me|make|build|design|use|switch to|try|remove|delete) (?:an? |the |my )?/,
      "",
    )
    .replace(/^(?:an?|the|my) /, "");

const familyHints: Record<keyof typeof families, string[]> = {
  quiet: ["minimal", "neutral", "gray", "grey", "white", "light", "calm"],
  green: ["botanical", "nature", "forest", "teal", "olive"],
  warm: ["gold", "autumn", "red", "yellow", "orange", "rust", "brown"],
  soft: ["pastel", "lavender", "pink", "light", "peach"],
  vivid: ["bright", "saturated", "bold", "colorful"],
  neon: ["electric", "purple", "contrast"],
  dark: ["black", "night", "moody", "midnight"],
  sea: ["blue", "coastal", "turquoise", "ocean", "cool"],
};
// Interleave families when browsing without a color cue.
const swatches = families.quiet.flatMap((_, index) =>
  (Object.keys(families) as (keyof typeof families)[]).map((family) => ({
    ...families[family][index],
    terms: [family, ...familyHints[family]],
  })),
);
const startsWord = (sentence: string, prefix: string) =>
  !!prefix && (" " + normalize(sentence)).includes(" " + prefix);

export function suggestions(value: string, design: Design | null, focus = ""): Suggestion[] {
  if (/[\r\n]/.test(value) || value.length > 155) return [];
  const prefix = value.match(/^.*(?:,\s*|;\s*| and | then )(?=(?:add|make|use|remove) )/i)?.[0] ?? "";
  const needle = normalize(value.slice(prefix.length));
  if (needle.length < 2) return [];
  const word = base(needle + " ").trim();
  const found: { result: Suggestion; score: number; bucket: string }[] = [];
  const add = (candidate: Suggestion, score = 0) => {
    const full = normalize(candidate.text);
    if (found.some((f) => normalize(f.result.text) === normalize(prefix + candidate.text))) return;
    if (full === needle) return;
    const weight = full.startsWith(needle)
      ? full.includes(" variant ") && !needle.includes("variant")
        ? 78
        : 100
      : score;
    const text = prefix ? prefix + candidate.text[0].toLowerCase() + candidate.text.slice(1) : candidate.text;
    const bucket = full.endsWith(" palette") ? "palette" : candidate.type;
    if (weight > 0) found.push({ result: { ...candidate, text }, score: weight, bucket });
  };
  const remove = /^(delete|remove)\b/.test(needle);
  if (design) {
    const { theme, parts } = design;
    // Reapplying a page alignment clears local overrides, including phone settings.
    const mobileOverride = parts.some((p) => p.settings.mobilealign);
    const reset = mobileOverride || theme.mobilealign || parts.some((p) => p.settings.align);
    const canAlign = (to: typeof theme.align) => reset || (theme.align ?? "auto") !== to;
    const commands = ["Try another palette", "Try another theme"];
    const crm = parts.find((p) => p.kind === "crm" && (p.id === focus || parts.length === 1));
    if (crm) commands.unshift(...suggestionsForCrm(crm.settings.sales ?? {}, currentMode(design, crm)));
    if (canAlign("center")) commands.push("Center the page");
    if (canAlign("alternate")) commands.push("Alternate section alignment");
    if (canAlign("auto")) commands.push("Use automatic alignment");
    if (mobileOverride || theme.mobilealign !== "center") commands.push("Center the page on mobile");
    if (canAlign("right")) commands.push("Align the page right");
    commands.push("Remix the colors");
    commands.push(darkMode(theme) ? "Switch to light mode" : "Switch to dark mode");
    if (theme.heading !== "serif") commands.push("Use a serif for headings");
    if (theme.pattern !== "grid") commands.push("Use a grid background");
    if (theme.accent !== "#008080") commands.push("Make the accent teal");
    commands.push(theme.motion === false ? "Turn on motion" : "Turn off motion");
    const workspaces = parts.filter((p) => p.kind === "workspace");
    const project =
      workspaces.find((p) => p.id === focus) ?? (workspaces.length === 1 ? workspaces[0] : undefined);
    if (project) {
      const view = currentMode(design, project);
      const scope = project.settings.scope ?? "all";
      if (view !== "calendar") commands.push("Switch to calendar view");
      if (view !== "list") commands.push("Show as a list");
      if (view !== "board") commands.push("Switch to board view");
      if (view !== "focus") commands.push("Switch to focus view", "Show one task at a time");
      commands.push("Add a task called Buy ice due Friday", "Archive completed tasks", "Undo task change");
      const { breakdown, measure, grouping } = project.settings;
      if (view !== "board" || grouping !== "owner") commands.push("Group tasks by person");
      if (view !== "board" || (grouping && grouping !== "status")) commands.push("Group tasks by status");
      const { fields = [], order } = project.settings;
      if (fields.length < 6) {
        for (const [name, add] of [
          ["priority", "Add a priority field"],
          ["notes", "Add a notes field"],
          ["approved", "Add a checkbox called Approved"],
          ["due time", "Add a due time"],
          ["deadline", "Add due dates"],
          ["area", "Add an Area dropdown with Stage, Food and Lights"],
        ])
          if (!fields.some((f) => f.label.toLowerCase() === name)) commands.push(add);
      }
      for (const field of fields) {
        if (field.type === "checkbox" || field.type === "choice") {
          if (view !== "board" || grouping !== field.key) commands.push("Group tasks by " + field.label);
          if (breakdown !== field.key) commands.push("Chart tasks by " + field.label);
        }
        if (order?.by !== field.key) commands.push("Sort tasks by " + field.label);
        commands.push("Remove the " + field.label + " field");
      }
      if (order) commands.push("Clear sort");
      if (order?.by !== "day") commands.push("Sort tasks by due date");
      if (order?.by !== "owner") commands.push("Sort tasks by owner");
      if (measure !== "hours") commands.push("Add time estimates");
      if (measure !== "points") commands.push("Track story points");
      if (measure !== "cost") commands.push("Add a cost field to each task");
      if (measure) commands.push("Hide " + (measure === "hours" ? "time estimates" : measure));
      if (measure !== "hours" || breakdown !== "owner") commands.push("Chart hours by person");
      if (measure !== "cost" || breakdown !== "day") commands.push("Chart costs by day");
      if (measure !== "points" || breakdown !== "status") commands.push("Chart points by status");
      if (breakdown !== "owner") commands.push("Show team workload");
      if (breakdown !== "day") commands.push("Chart tasks by day");
      if (breakdown !== "status") commands.push("Show progress by status");
      if (breakdown) commands.push("Hide workload chart");
      if (scope !== "mine") commands.push("Show only my tasks");
      if (scope !== "mine-open") commands.push("Show my unfinished tasks");
      if (scope !== "open") commands.push("Hide completed tasks");
      if (scope !== "all") commands.push("Show all tasks");
    }
    if ((theme.size ?? 16) < 32) commands.push("Make it easier to read");
    commands.push("Make the page compact", "Use a roomy layout");
    const ordered = [...design.parts].sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
    for (const { kind, settings, id, items } of ordered) {
      const part = labelFor(kind);
      if (focus !== id && parts.some((p) => p.kind === kind && p.id !== id)) continue;
      if (design.parts.length > 1)
        commands.push((needle.startsWith("del") ? "Delete" : "Remove") + " the " + part);
      if (
        kind !== "hero" &&
        (id === focus || parts.length === 1 || word.includes("variant") || word.startsWith(part))
      ) {
        const current = currentMode(
          design,
          parts.find((p) => p.id === id)!,
        );
        for (const mode of modesFor(kind)) {
          if (mode === current || !canShow(design, undefined, mode)) continue;
          if (id === focus || parts.length === 1) commands.push(viewPrompt(mode));
          const prefix = word.replace(/^(?:variant|layout|view)\s*/, "");
          add(
            { text: "Make the " + part + " variant " + mode, type: "edit" },
            /^(?:variant|layout|view)/.test(word) && mode.startsWith(prefix) ? 90 : 0,
          );
        }
      }
      if (kind === "navbar") {
        commands.push(settings.sticky ? "Unpin the navbar" : "Make the navbar sticky");
        if (settings.background !== "#000080" || settings.height !== 64)
          commands.push("Make the navbar navy and 64px high");
        if (settings.variant !== "pill") commands.push("Make the navbar pill shaped");
      }
      if (kind === "sidebar") {
        if ((settings.width ?? 248) <= 1944) commands.push("Make the sidebar wider");
        commands.push("Put the sidebar on the " + (settings.side === "right" ? "left" : "right"));
      }
      if (kind === "hero") {
        if (settings.feature) commands.push("Hide the hero detail");
        if (settings.feature !== "event" && featureSource(design, "event"))
          commands.push("Show the next event in the hero");
        if (settings.feature !== "bag" && featureSource(design, "bag"))
          commands.push("Show the shopping bag in the hero");
        commands.push("Try another hero layout");
        for (const layout of heroLayouts) {
          const name = modeLabel(layout, "hero").toLowerCase();
          const query = word.replace(/^(?:hero )?(?:layout|cover)\s*/, "");
          if (layout !== settings.variant)
            add(
              { text: "Make the hero layout " + name, type: "edit" },
              /^(?:hero )?(?:layout|cover)\b/.test(word) &&
                (name.startsWith(query) || layout.startsWith(query))
                ? 85
                : 0,
            );
        }
        if (settings.variant !== "stack" || settings.crop !== "wide")
          commands.push("Use a wide coastal photo for the hero");
        if (settings.align !== "center" || settings.mobilealign) commands.push("Center the hero");
        if (settings.align !== "right" || settings.mobilealign !== "center")
          commands.push("Right-align the hero on desktop and center it on mobile");
        if (settings.mobilealign !== "center") commands.push("Center the hero on phones");
      }
      if (kind === "gallery") {
        if (!settings.search) commands.push("Make the gallery searchable");
        if (settings.columns !== 3) commands.push("Use three gallery columns on desktop");
        if (items.length > 1) commands.push("Move the second image to the top of the gallery");
      }
      if (settings.background !== "#000080") commands.push("Make the " + part + " navy");
      if ((settings.size ?? 24) <= 156) commands.push("Make the " + part + " larger");
    }
    for (const text of commands)
      add(
        { text, type: "edit" },
        word.length >= 2 && !remove && !/^add\b/.test(needle) && startsWord(text, word) ? 86 : 0,
      );
    const selected = parts.find((p) => p.id === focus)?.settings;
    if (selected) {
      if (selected.background !== "#000080") add({ text: "Make it navy", type: "edit" });
      if ((selected.size ?? 24) <= 156) add({ text: "Make it larger", type: "edit" });
      if (selected.width !== 240) add({ text: "Make it 240px wide", type: "edit" });
    }
    if (remove) return found.slice(0, 7).map((f) => f.result);
  }
  if (!design)
    for (const text of ideas) {
      const topic = base(normalize(text));
      const subject = word.replace(/\s+((?:web)?site|page|homepage)$/, "");
      const onTopic =
        subject.length >= 2 &&
        topic.split(" ").some((_w, i, parts) => parts.slice(i).join(" ").startsWith(subject));
      add(
        { text, type: "idea" },
        onTopic && !needle.startsWith("add")
          ? topic.startsWith(subject)
            ? 88
            : subject.length >= 3
              ? 68
              : 0
          : 0,
      );
    }
  if (!/^(?:use|set|switch|try|apply|change)\b|^make (?:the|my|it)\b/.test(needle)) {
    for (const e of allElements) {
      if (single.has(e.key) && design?.parts.some((p) => p.kind === e.key)) continue;
      const terms = e.terms.filter((t) => normalize(t).startsWith(word));
      const label =
        terms.find((t) => t !== e.key || t === labelFor(e.key)) ??
        (terms.includes(e.key) && normalize(labelFor(e.key)).includes(word) ? e.key : undefined);
      // Display the matching alias so that every completion visibly follows
      // the words being typed. Hide internal names outside the labels.
      const score =
        word && label && (word.length >= 2 || normalize(labelFor(e.key)).startsWith(word))
          ? 85
          : word.length > 2 && normalize(labelFor(e.key)).includes(" " + word)
            ? 51
            : 0;
      const alternate =
        word.length >= 2 &&
        label &&
        label !== labelFor(e.key) &&
        label !== e.key &&
        !normalize(e.text).startsWith(needle);
      const text = alternate
        ? "Add " + (/s$/.test(label) ? "" : /^[aeio]/i.test(label) ? "an " : "a ") + label
        : e.text;
      add({ text, type: e.type }, score);
    }
  }
  if (!/^add\b/.test(needle))
    for (const t of themes) {
      if (design?.theme.style === t.key) continue;
      const phrase = word.replace(/^(?:theme|style) (?:to )?/, "");
      const example = exampleCommand(t.key);
      const candidate = design ? t : { ...t, text: example };
      add(candidate, startsWord(styleNames[t.key], phrase) ? 75 : 0);
    }
  if (design && !/^add\b/.test(needle))
    for (const entry of swatches) {
      if (design.theme.background === entry.colors[0]) continue;
      const phrase = word.replace(/^(?:palette|colors) (?:to )?/, "").replace(/ (?:palette|colors?)$/, "");
      const match =
        phrase && (startsWord(entry.label, phrase) || entry.terms.some((key) => key.startsWith(phrase)));
      add(
        { text: "Use the " + entry.label + " palette", type: "theme", colors: entry.colors },
        match || word === "palette" || word === "colors" ? 74 : 0,
      );
    }
  const art =
    /^(?:(?:add|use|insert) (?:an? |the )?)?(?:hero )?(?:photo|image|picture)(?: of|:| for)? (?:an? |the )?(.{2,})$/.exec(
      needle,
    );
  const request =
    art?.[1] ?? /^(?:use|add) (?:an? |the )?([a-z]{3,}) (?:photo|image|picture)$/.exec(needle)?.[1];
  if (request) {
    const places = imagePlaces(design);
    const place = needle.includes("hero ")
      ? places.find((p) => p.id === "hero")
      : (places.find((p) => p.id === focus) ?? places[0]);
    if (place) {
      const related = subjectImages(request);
      const matches = [...new Set([...related, ...assetIds])].filter(
        (key) =>
          key !== place.part?.image &&
          (related.includes(key) ||
            key.startsWith(request) ||
            images[key].tags.split(",").some((t) => t.startsWith(request))),
      );
      for (const key of matches.sort((a, b) => Number(b === request) - Number(a === request)).slice(0, 7)) {
        add({ text: place.prompt(key), type: "image", image: key }, key === request ? 96 : 76);
      }
    }
  }
  const groups = new Map<string, Suggestion[]>();
  for (const { result, bucket } of found.sort((a, b) => b.score - a.score)) {
    const group = groups.get(bucket) ?? [];
    group.push(result);
    groups.set(bucket, group);
  }
  const results: Suggestion[] = [];
  for (let i = 0; i < 7; i++) for (const group of groups.values()) if (group[i]) results.push(group[i]);
  return results.slice(0, 7);
}
