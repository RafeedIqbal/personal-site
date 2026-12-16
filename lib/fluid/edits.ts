import { setColorMode } from "./colors.ts";
import { literalHeadline } from "./literal.ts";
import { positionChart } from "./chartPlacement.ts";
import { featureRequest, featureSource } from "./feature.ts";
import { distributionRequest, mentionsDistribution, setDistribution } from "./distribution.ts";
import { salesSteps } from "./sales/language.ts";
import { appearance } from "./sales/appearance.ts";
import { configureCrm, startsCrm, crmTheme } from "./sales/commands.ts";
import { workspaceScope } from "./workspace.ts";
import { adapt, demo } from "./adapt.ts";
import { modeLabel } from "./modes.ts";
import { insert, music, start, target } from "./catalog.ts";
import {
  FluidError,
  styles,
  validateEdit,
  type Design,
  type Edit,
  type Font,
  type Kind,
  type Part,
  type Style,
} from "./design.ts";
import { starterStyle } from "./alignment.ts";
import { fromExample, showcase } from "./showcase.ts";
import { freshColors, remixColors } from "./colorways.ts";
import { compositionIds } from "./compositions.ts";
import { hasEdition, preferredCover, direction, styleNames, heroLayouts, patterns } from "./directions.ts";
import { applyPalette, palettes, nextPalette } from "./palettes.ts";
import { aliases } from "./aliases.ts";
import { editSection } from "./sections.ts";
import { subjectImages } from "./subjects.ts";
import { imagePlaces, imageLabel, setPartImage } from "./pictures.ts";
import { assetIds, images, type ImageId } from "./images.ts";

export const colorNames: Record<string, string> = {
  white: "#ffffff",
  black: "#000000",
  red: "#d92026",
  blue: "#215ced",
  green: "#117a48",
  navy: "#000080",
  navyblue: "#000080",
  pink: "#ff99bf",
  teal: "#008080",
  lilac: "#d9c5f8",
  orange: "#ff7a21",
  yellow: "#ffdf37",
  purple: "#7638ba",
  violet: "#8245f0",
  cyan: "#00ffff",
  gray: "#808080",
  grey: "#808080",
  charcoal: "#252a2e",
  indigo: "#4b0082",
  lime: "#bcf04c",
  mint: "#b2f5d5",
  lavender: "#e6e6fa",
  cream: "#fff7de",
  olive: "#797836",
  brown: "#70402c",
  gold: "#ffd700",
  beige: "#f5f5dc",
  coral: "#ff7f50",
  burgundy: "#800020",
  maroon: "#800000",
  salmon: "#fa8072",
  skyblue: "#87ceeb",
  turquoise: "#40e0d0",
  magenta: "#ff00ff",
  silver: "#c0c0c0",
  cobalt: "#0847cc",
  forest: "#144837",
  sage: "#aebba1",
  emerald: "#05864b",
  peach: "#ffbe9d",
  plum: "#582955",
  ivory: "#fffff0",
  rust: "#a53c21",
  crimson: "#c61742",
  raspberry: "#b4164b",
  amber: "#ffbb24",
  aqua: "#3ce5d0",
  chocolate: "#573723",
  periwinkle: "#c2c8ff",
  blush: "#ffdce5",
  sand: "#eaddc3",
  ice: "#ddf4ff",
  mustard: "#e1ad01",
  lemon: "#fff06c",
  tan: "#d2b48c",
  linen: "#faf0e6",
  sky: "#87ceeb",
  scarlet: "#e53623",
  midnight: "#0d1532",
  indianred: "#cd5c5c",
};
// JavaScript's ASCII word boundary misses names ending in accents, like “résumé”.
const tokenChar = "[\\p{L}\\p{M}\\p{N}_]";
const names = [...aliases.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^$(){}\u005b\u005d|\\]/g, "\\$&"))
  .join("|");
const expression = new RegExp("(?<!" + tokenChar + ")(" + names + ")(?!" + tokenChar + ")", "gu");

export function mentions(input: string) {
  return [...input.toLowerCase().matchAll(expression)].map((match) => ({
    kind: aliases.get(match[1])!,
    name: match[1],
    index: match.index,
  }));
}

const namedColor = new RegExp(
  "#[a-f0-9]{6}\\b|#[a-f0-9]{3}\\b|\\b(" + Object.keys(colorNames).join("|") + ")\\b",
  "g",
);
export function hex(value: string) {
  const lower = value.trim().toLowerCase();
  if (/^#[a-f0-9]{3}$/.test(lower)) return "#" + [...lower.slice(1)].map((c) => c + c).join("");
  return Object.hasOwn(colorNames, lower) ? colorNames[lower] : lower;
}

function fromWords(s: string) {
  return s.replace(/\b(one|two|three|four|five|six)\b/g, (word) =>
    String("one two three four five six".split(" ").indexOf(word) + 1),
  );
}

// Resolve full labels before style hints. Longer labels win when two
// directions share a suffix. Compile once for both the editor and planner.
const namedStyles = new Map(styles.map((k) => [styleNames[k].toLowerCase(), k]));
const styleLabel = new RegExp(
  "\\b(" +
    [...namedStyles.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^$(){}\u005b\u005d|\\]/g, "\\$&"))
      .join("|") +
    ") (?:theme|style|aesthetic)\\b",
  "i",
);
export function namedStyle(input: string) {
  const key = styleLabel.exec(input)?.[1];
  return key ? namedStyles.get(key.toLowerCase()) : undefined;
}
// A short, complete request for a named look is a theme operation. Match
// the whole phrase so a new subject, color, image or section still goes to
// the planner. Compound theme names win over generic adjectives.
export function requestedLook(phrase: string): Style | undefined {
  const raw = phrase
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.?!]+$/, "")
    .trim()
    .replace(/^please /, "")
    .replace(
      /^(?:i(?:'d like| want)|try|use|switch to|apply|go for|go with|give (?:me|this|it|(?:my|the|this) (?:page|app|site|website))|make (?:this|it|(?:my|the|this) (?:page|app|site|website))(?: (?:look|feel)(?: more)?(?: like)?)?) /,
      "",
    )
    .replace(/^(?:(?:the )?(?:look|feel|style|aesthetic) of )?(?:an? |the )?/, "");
  const match = /^(.+?)(?:[- ](?:inspired|themed|esque))? (?:theme|style|feel|look|aesthetic|vibe)$/.exec(
    raw,
  );
  if (!match) return;
  const byKey = (name: string) =>
    namedStyles.get(name) ?? (styles.includes(name as Style) ? (name as Style) : undefined);
  const label = match[1];
  const exact = byKey(label);
  if (exact) return exact;
  const simple = label
    .replace(
      /^(?:(?:shiny|glossy|playful|geometric|sleek|classic|bold|clean|vibrant|elegant|nostalgic|soft|polished) ){1,2}/,
      "",
    )
    .replace(/ (?:home ?page|web ?site|site|page)$/, "");
  return (
    byKey(simple) ??
    (/^(?:'?(?:19)?90'?s|nineties|geocities|web 1\.0|retro|art deco|brutalist|synthwave|cyberpunk|early 2000s)$/.test(
      simple,
    )
      ? simple === "early 2000s"
        ? "y2k"
        : detectStyle(simple)
      : undefined)
  );
}
export function detectStyle(input: string): Style | undefined {
  const label = namedStyle(input);
  if (label) return label;
  if (/\by2k\b/i.test(input)) return "y2k";
  if (/\b(?:vaporwave|synthwave)\b/i.test(input)) return "vapor";
  if (/\b(?:cyberpunk|brutalist|memphis|bauhaus|art deco|diner|arcade|blueprint)\b/i.test(input)) {
    return /cyberpunk/i.test(input)
      ? "cyber"
      : /brutal/i.test(input)
        ? "brutal"
        : /art deco/i.test(input)
          ? "gold"
          : /diner/i.test(input)
            ? "diner"
            : /memphis/i.test(input)
              ? "memphis"
              : /bauhaus/i.test(input)
                ? "bauhaus"
                : /arcade/i.test(input)
                  ? "arcade"
                  : "blueprint";
  }
  if (/(\b(19)?90'?s\b|nineties|y2k|retro|geocities|web 1\.0)/i.test(input)) return "orbital";
  if (/zine|photocop|punk|grung/i.test(input)) return "xerox";
  if (/festival|poster|brutalist/i.test(input)) return "poster";
  if (/dashboard|analytics/i.test(input)) return "signal";
  if (/coast|photos?|photograph|ocean|seaside/i.test(input)) return "coast";
  if (/architect|numbered|monochrome|minimal/i.test(input)) return "index";
  if (/recipe|cook|handwrit/i.test(input)) return "kitchen";
  if (/book|magazine|literary|journal|editorial/i.test(input.replace(/guest ?book/i, ""))) return "journal";
  if (/botanic|flower|garden/i.test(input)) return "garden";
  if (/dark|midnight/i.test(input)) return "night";
  if (/bubble|kawaii|pastel|candy/i.test(input)) return "candy";
  if (/light|modern|clean|bright/i.test(input)) return "studio";
}

export function detectFont(s: string): Font | undefined {
  for (const [match, key] of [
    [/syne/, "syne"],
    [/newsreader/, "news"],
    [/chakra petch/, "tech"],
    [/rowdies/, "chunk"],
    [/yeseva(?: one| 1)?/, "ornate"],
    [/bodoni moda/, "bodoni"],
    [/black ops(?: one| 1)?/, "stencil"],
    [/shrikhand/, "swash"],
    [/special elite/, "elite"],
    [/fredoka/, "soft"],
    [/sora/, "sora"],
    [/alegreya sans/, "alegreya"],
    [/bebas|tall/, "tall"],
    [/unbounded|wide/, "wide"],
    [/condensed|barlow/, "condensed"],
    [/righteous/, "rounded"],
    [/outfit/, "outfit"],
    [/dm serif/, "editorial"],
    [/cormorant|garamond/, "fine"],
    [/lora/, "book"],
    [/plex/, "plex"],
    [/silkscreen/, "bitmap"],
    [/bungee/, "block"],
    [/pacifico/, "script"],
  ] as const)
    if (match.test(s)) return key;
  if (/sans|arial|helvetica|inter\b/.test(s)) return "sans";
  if (/grotesk|geometric/.test(s)) return "grotesk";
  if (/georgia|times new roman|classic/.test(s)) return "classic";
  if (/serif|fraunces|elegant/.test(s)) return "serif";
  if (/mono|courier|typewriter/.test(s)) return "mono";
  if (/pixel|arcade|vt323/.test(s)) return "pixel";
  if (/bold|heavy|impact|archivo/.test(s)) return "heavy";
  if (/handwrit|handletter|cursive|script|caveat/.test(s)) return "hand";
  if (/system/.test(s)) return "system";
}

function pick(design: Design, kind: Kind, focus?: string) {
  const parts = design.parts.filter((p) => p.kind === kind);
  if (parts.length > 1 && !parts.some((p) => p.id === focus)) {
    throw new FluidError("Which " + kind + " do you mean? Try using its title.");
  }
  return parts.find((p) => p.id === focus) ?? parts[0];
}

function rename(s: string, raw: string) {
  const found = /^(?:call|rename|title|name) (?:the |my )?(.+?) (?:to |as )?["“']?(.+?)["”']?$/i.exec(raw);
  const match = mentions(s)[0];
  if (!found || !match || match.index! > 14) return;
  const value = raw
    .slice(match.index! + match.name.length)
    .replace(/^\s*(?:to |as )?["“']?/i, "")
    .replace(/["”']$/, "")
    .trim();
  if (value) return { kind: match.kind, value };
}

const localForm = "This form shows a local preview. It doesn’t send messages or save visitor input.";
const sliderNote = "I used a sliding carousel because 3D rotation isn’t available.";
const onePage = "I linked these sections on one page. Fluid supports single-page sites.";
export function configure(part: Part, s: string) {
  if (/\bicon\b/.test(s)) {
    const icon = /hide|remove|without|no icon/.test(s)
      ? "none"
      : /\b(star|disc|flower|waves|bolt|heart|camera|compass|none)\b/.exec(s)?.[1];
    if (icon) part.settings.icon = icon as Part["settings"]["icon"];
  }
  if (part.kind === "gallery" || part.kind === "cards" || part.kind === "products") {
    const crop = /\b(wide|square|portrait|original)\b/.exec(s)?.[1];
    if (crop && !/\d/.test(s)) part.settings.crop = crop as Part["settings"]["crop"];
    if (/\bsearch(able)?\b/.test(s)) part.settings.search = true;
    if (/filter|genre/.test(s)) part.settings.filter = true;
    if (
      /genre/.test(s) &&
      part.items.every((item) => !item.tag || ["coast", "mountains"].includes(item.tag))
    ) {
      part.items = part.items.map((item, i) => ({ ...item, tag: music[i % music.length].tag }));
    }
    if (part.kind === "gallery" && /carousel|slider|slideshow/.test(s)) part.settings.variant = "slider";
    if (/grid/.test(s)) part.settings.variant = "grid";
    if (part.kind === "gallery" && /masonry/.test(s)) {
      part.settings.variant = "masonry";
      if (!crop) delete part.settings.crop;
    }
    if (/list (view|layout)/.test(s)) part.settings.variant = "list";
  }
  if (["navbar", "sidebar"].includes(part.kind) && /\b(sticky|pinned|fixed|pin|unpin)\b/.test(s)) {
    part.settings.sticky = !/unpin|not sticky|stop|disable|remove|unstick/.test(s);
  }
  if (part.kind === "sidebar" && /\b(right|left)\b/.test(s))
    part.settings.side = s.includes("right") ? "right" : "left";
  if (part.kind === "navbar") {
    if (/pill|floating/.test(s)) part.settings.variant = "pill";
    if (/numbered/.test(s)) part.settings.variant = "numbered";
    if (/toolbar|retro/.test(s)) part.settings.variant = "toolbar";
  }
  if (part.kind === "schedule" && /events/.test(s)) part.title = "Events";
  if (part.kind === "form") {
    if (/book/.test(s)) {
      part.settings.variant = "booking";
      part.title = "Book a visit";
      part.label = "Booking";
    }
    if (/subscribe|newslet|signup/.test(s)) {
      part.settings.variant = "subscribe";
      part.title = "Newsletter";
      part.label = "Newsletter";
    }
  }
}

// Parse the command before touching the value. Colons, verbs and color
// names inside quoted copy are literal, including on non-hero sections.
function copyRequest(input: string) {
  const question = /^(?:can|would|could|will) you /i.exec(input);
  const command = (question ? input.slice(question[0].length).replace(/\?$/, "") : input).replace(
    /^please /i,
    "",
  );
  const say =
    /^(?:the |my )?(hero|hero headline|headline|main title|heading|title|tagline|subheading) should (?:say|read) (.+?)(?: instead)?\.?$/i.exec(
      command,
    );
  if (say) {
    return {
      subject: /^(?:hero|main)/i.test(say[1]) ? "hero" : undefined,
      key: /^(?:hero|main)/i.test(say[1]) ? "headline" : say[1].toLowerCase(),
      copy: say[2],
    };
  }
  const explicit =
    /^(?:change|set|rename|update|replace|rewrite|make) (?:the |my )?(?:(.+?) )?(headline|heading|title|subtitle|subheading|subhead|tagline|description|body text|text|label)(?: (?:of|on|in) (?:the )?([^:"“”]{1,90}?)(?: section)?)?(?: (?:text|copy))?(?:\s*:\s*| (?:(?:to )?(?:read|say) (?=["“])|(?:to|with|say|read) |(?=["“])))([\s\S]+)$/i.exec(
      command,
    );
  if (explicit)
    return { subject: explicit[3] ?? explicit[1], key: explicit[2].toLowerCase(), copy: explicit[4] };
}

// Only parse edits whose meaning we can establish. Leave creative copy, combined
// briefs and new subjects to the structured model, including initial site creation.
export function directEdit(input: string, prior: Design | null, focus = "", variation = ""): Edit | null {
  // Exact style-only requests can render locally. Extra details, such as a
  // subject, sections, title or palette, still belong to the planner.
  const clean = input
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[.!?]+$/, "");
  if (!prior) {
    const brief = clean
      .replace(/^(?:please )?(?:build|create|make|design|give|show|use|try)(?: me)? /, "")
      .replace(/^(?:an? |the )/, "");
    const era =
      /^('?(?:19)?90'?s|nineties|geocities|web 1\.0|y2k|early 2000s)(?:[- ]esque)?(?:[- ](?:themed|style|inspired|aesthetic))?(?: (?:web ?site|site|home ?page|page))?$/.exec(
        brief,
      );
    const style = era
      ? /y2k|2000/.test(era[1])
        ? "y2k"
        : "orbital"
      : (requestedLook(brief) ?? namedStyles.get(/^(.+?) (?:theme|style|aesthetic)$/.exec(brief)?.[1] ?? ""));
    if (style) {
      const page = showcase(style);
      if (variation) Object.assign(page.theme, freshColors(style, variation));
      return validateEdit(page, "page");
    }
  } else if (/^remix (?:the |these |my )?(?:colors|palette)$/.test(clean)) {
    return validateEdit({ ...prior, theme: remixColors(prior.theme) }, "page", undefined, prior);
  }
  const starter = !prior && fromExample(input.trim());
  if (starter) {
    if (!starter.change) return validateEdit(starter.design, "page");
    const changed = directEdit(starter.change, starter.design, "page");
    return changed && { ...changed, focus: "page" };
  }
  if (prior?.parts.some((p) => p.kind === "crm" && (prior.parts.length === 1 || p.id === focus)))
    input = salesSteps(input);
  if (mentionsDistribution(input) && !/\bthen\b/i.test(input) && distributionRequest(input).data)
    return directStep(input, prior, focus);
  // A sequence is atomic. If any step needs the planner send it the whole brief,
  // without a partial local edit. Leave quoted copy and names intact.
  if (!/["“”]|\b(?:rename|name|title|call)\b/i.test(input)) {
    const clauses = input.split(/\s*(?:[,;]?\s*\b(?:and )?then\b|;|\r?\n)\s*/i).filter(Boolean);
    if (clauses.length > 1) {
      if (clauses.length > 12) return null;
      const notes = new Set<string>();
      let result: Edit | null = null;
      let slot: Part | undefined;
      for (const clause of clauses) {
        const before: Design | null = result?.design ?? prior;
        const previous: string = result?.focus ?? focus;
        // A bare image request immediately after creating a hero or story
        // fills its slot. An explicit image section is always separate.
        const image =
          slot &&
          /^(?:add|include|put in|insert) (?:an? |the )?(?:[\p{L}'’-]+ ){0,4}(?:image|photo|picture|photograph)[.!]?$/iu.test(
            clause,
          ) &&
          !/\b(?:new|another|separate|standalone|second|additional)\b/i.test(clause);
        if (image && slot && before) {
          const specific = assetFor(clause);
          const plain =
            /^(?:add|include|put in|insert) (?:an? |the )?(?:image|photo|picture|photograph)[.!]?$/i.test(
              clause,
            );
          if (!specific && !plain) return null;
          const next = structuredClone(before);
          const owner = target(next, slot.id)!;
          setPartImage(owner, specific ?? owner.image ?? "cove");
          result = validateEdit(next, owner.id, undefined, prior);
          slot = undefined;
          continue;
        }
        result = directStep(clause, before, previous);
        if (!result) return null;
        if (result.note) notes.add(result.note);
        const created: Part | undefined = target(result.design, result.focus);
        slot =
          created &&
          ["hero", "article"].includes(created.kind) &&
          !before?.parts.some((p) => p.id === created.id)
            ? created
            : undefined;
      }
      // Show the beginning of a new page. Later edits can still focus the
      // last changed section, and each clause uses its predecessor's target.
      if (!prior && result && result.design.parts.length > 1) result.focus = "page";
      if (result && notes.size) result.note = [...notes].join(" ").slice(0, 240);
      return result;
    }
  }
  const changed = directStep(input, prior, focus);
  if (
    variation &&
    prior &&
    changed &&
    (changed.design.theme.style !== prior.theme.style || requestedLook(clean) === prior.theme.style) &&
    !changed.design.theme.background &&
    !changed.design.theme.accent &&
    !/^use the .+ theme$/.test(clean) &&
    !clean.match(namedColor)
  ) {
    const colors = freshColors(changed.design.theme.style, variation);
    if (prior.theme.style === changed.design.theme.style && colors.background === prior.theme.background)
      Object.assign(changed.design.theme, remixColors({ ...changed.design.theme, ...colors }));
    else Object.assign(changed.design.theme, colors);
    if (changed.note === "You’re already using this setting.") delete changed.note;
  }
  return changed;
}

function directStep(input: string, prior: Design | null, focus: string): Edit | null {
  const raw = input
    .trim()
    .replace(/[.?!]+$/, "")
    .trim();
  const s = fromWords(
    raw
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/^please /, "")
      .replace(/navy blue/, "navyblue"),
  );
  const design = prior ? structuredClone(prior) : start();
  // "text" is also an alias for an article. Treat it as a style property
  // when changing text color so the intended section remains the target.
  const colorEdit = s.match(namedColor);
  const matches = mentions(s).filter((m) => !(colorEdit && m.name === "text" && prior));
  const kindsHere = [...new Set(matches.map((m) => m.kind))];
  const done = (id: string, note?: string, setting = false) => {
    // A search or chart selection can still narrow a workspace even if the
    // requested scope matches its saved setting. Only the client sees that.
    const reset = workspaceScope(s) && design.parts.some((p) => p.id === id && p.kind === "workspace");
    if (!reset && JSON.stringify(prior) === JSON.stringify(design)) {
      const workspace = design.parts.find((p) => p.id === id && p.kind === "workspace");
      if (workspace) {
        const chart = workspace.settings.breakdown && /chart|plot|graph|workload|by person/.test(s);
        return validateEdit(
          design,
          id,
          chart ? "The chart is already showing this view." : "Your workspace already uses this setting.",
          prior,
        );
      }
      if (setting) {
        const part = design.parts.find((p) => p.id === id);
        const view = part?.settings.variant;
        const density = /\b(?:compact|condensed|comfortable|roomy|spacious)\b/.test(s);
        const message =
          view && !density
            ? "Already using " + modeLabel(view, part.kind) + " view."
            : "You’re already using this setting.";
        return validateEdit(design, id, message, prior);
      }
      throw new FluidError("That’s already on the page. Try changing its style or content.");
    }
    if (design.name === "Untitled" && design.parts.length) {
      const first = design.parts[0];
      design.name = first.kind === "navbar" ? "Navigation" : first.title;
    }
    return validateEdit(design, id, note, prior);
  };
  if (!s) throw new FluidError("Describe a website or an edit first.");
  if (prior) {
    const heading = prior.parts.some((p) => p.kind === "hero") && literalHeadline(raw);
    if (heading) {
      const hero = pick(design, "hero", focus);
      if (!hero || (heading.previous !== undefined && heading.previous !== hero.title)) return null;
      if (heading.value.length > 90) throw new FluidError("That headline is too long. Try a shorter one.");
      hero.title = heading.value;
      return done(hero.id);
    }
    const feature = featureRequest(raw);
    if (feature) {
      const hero = pick(design, "hero");
      if (!hero) throw new FluidError("Add a hero first.");
      if (feature === "off") {
        delete hero.settings.feature;
        delete hero.settings.featureTarget;
      } else {
        if (!featureSource(design, feature))
          throw new FluidError(
            feature === "event"
              ? "Use one schedule with events to connect the hero."
              : "Use one product grid to connect the shopping bag.",
          );
        if (hero.settings.feature !== feature) delete hero.settings.featureTarget;
        hero.settings.feature = feature;
      }
      return done(hero.id, undefined, true);
    }
    // Replace only a unique, verbatim match. Quoted copy can itself
    // contain a color or the name of a component.
    const replacement =
      /^(?:please )?(?:replace|change|swap) ["“]([^"”]+)["”] (?:to|with|for) ["“]([^"”]+)["”]$/i.exec(raw);
    if (replacement) {
      const fields = ["title", "label", "text"] as const;
      const matches = design.parts.flatMap((part) =>
        fields.filter((field) => part[field] === replacement[1]).map((field) => ({ part, field })),
      );
      if (matches.length !== 1 || !replacement[2].trim()) return null;
      const { part, field } = matches[0];
      part[field] = replacement[2].trim();
      return done(part.id);
    }
  }
  if (prior) {
    const sales = design.parts.filter((p) => p.kind === "crm");
    const crm = sales.find((p) => p.id === focus) ?? (sales.length === 1 ? sales[0] : undefined);
    if (
      crm &&
      (crm.id === focus || design.parts.length === 1 || /\b(?:deals?|sales|crm|pipeline)\b/.test(s))
    ) {
      const name =
        /^(?:rename|call|name|change|set) (?:the |this |my )?(?:app|crm|workspace|title|sales app|it)(?: (?:title|name))? (?:to |as |to say )?["“]?(.+?)["”]?$/i.exec(
          raw,
        );
      if (
        name &&
        !/^(?:color|colour|font|size|layout|theme|by|style|into|view|background|in|to)\b/i.test(name[1]) &&
        /^(?:rename|call|name)\b| (?:name|title) to /i.test(raw)
      ) {
        crm.title = name[1].trim();
        if (design.parts.length === 1) design.name = crm.title;
        return done(crm.id);
      }
      if (
        /^(?:make (?:it|this|the (?:app|table|crm)) |use (?:a )?)?(?:denser|more dense|compact|more compact|tighter|denser rows?|compact mode|compact layout|dense mode|less spacing)$/.test(
          s,
        )
      ) {
        crm.settings.density = "compact";
        return done(crm.id, undefined, true);
      }
      if (
        /^(?:make (?:it|this|the (?:app|table|crm)) |use (?:a )?)?(?:roomier|more spacious|less dense|more roomy|comfortable|roomy mode|more spacing|spacious layout|easier to (?:read|scan)|more readable)$/.test(
          s,
        )
      ) {
        crm.settings.density = "roomy";
        return done(crm.id, undefined, true);
      }
      if (
        /^(?:round (?:the )?corners more|make (?:the )?(?:corners|cards|buttons) (?:rounder|more rounded))$/.test(
          s,
        )
      ) {
        design.theme.radius = Math.min(40, (design.theme.radius ?? 12) + 6);
        return done("page", undefined, true);
      }
      if (
        colorEdit &&
        /^(?:(?:set|use|apply|change) (?:the |our |my |this )?(?:brand|primary|accent) colou?r (?:to )?|make (?:it|the crm) )(?:#[0-9a-f]{3,6}|[a-z]+)$/.test(
          s,
        )
      ) {
        const accent = hex(colorEdit[0]);
        if (design.parts.length === 1) {
          design.theme.accent = accent;
          delete crm.settings.accent;
        } else crm.settings.accent = accent;
        return done(crm.id, undefined, true);
      }
      if (appearance(design, crm, raw)) return done(crm.id, undefined, true);
      if (configureCrm(crm, raw)) return done(crm.id, undefined, true);
    }
  }
  if (mentionsDistribution(s)) {
    const spec = distributionRequest(raw);
    if (spec.simple && (spec.data || spec.title || spec.count !== undefined)) {
      const adding = spec.adding || /^plot\b/.test(s);
      const current = !adding && prior ? pick(design, "histogram", focus) : undefined;
      if (!current && !spec.named) return null;
      if (!prior) design.theme.style = starterStyle("histogram");
      const part = current ?? insert(design, "histogram");
      setDistribution(part, spec);
      if (prior && !current) positionChart(design, part);
      return done(part.id, undefined, true);
    }
  }
  if (!prior && (startsCrm(s) || (demo(s) && !/task|workspace/.test(s)))) {
    design.theme = crmTheme();
    const section = insert(design, "crm");
    if (/\bdark\b/.test(s)) setColorMode(design.theme, true);
    return done(section.id);
  }
  if (!prior && demo(s)) {
    design.theme = {
      style: "cloud",
      align: "auto",
      width: 1240,
      spacing: 30,
      radius: 18,
      pattern: "plain",
      background: "#faf9f5",
      ink: "#222337",
      accent: "#463dc7",
    };
    return done(insert(design, "workspace").id);
  }
  if (prior && design.parts.length === 1 && design.parts[0].kind === "workspace") {
    const rename =
      /^(?:rename|call|name) (?:it|this|the (?:app|project|workspace)) (?:to |as )?["“]?(.+?)["”]?$/i.exec(
        raw,
      );
    if (rename) {
      design.name = design.parts[0].title = rename[1].trim();
      return done(design.parts[0].id);
    }
  }
  const adaptation = adapt(design, s, focus, !!prior, raw);
  if (adaptation) return done(adaptation.id, undefined, true);
  if (prior) {
    const position = /^move (?:the |my )?(.+?) (?:to the )?(up|down|top|bottom)$/.exec(s);
    const duplicate = /^(?:copy|clone|duplicate|make a copy of) (?:the |my )?(.+)$/.exec(s);
    const relative = /^(?:move |put )(?:the |my )?(.+?) (before|after|below|above) (?:the |my )?(.+)$/.exec(
      s,
    );
    const selected = target(design, focus);
    const resolve = (name: string) => {
      if (/^(?:it|this|that|(?:this |selected )?section)$/.test(name)) return selected;
      const kind = aliases.get(name) ?? aliases.get(name.replace(/ section$/, ""));
      if (kind) return pick(design, kind, focus);
      const exact = design.parts.filter((p) => p.title.toLowerCase() === name);
      if (exact.length === 1) return exact[0];
    };
    if (position || duplicate) {
      const part = resolve((position ?? duplicate)![1]);
      if (part)
        return editSection(
          prior,
          part.id,
          position ? (position[2] as "up" | "down" | "top" | "bottom") : "duplicate",
        );
    }
    if (relative) {
      const moved = resolve(relative[1]),
        anchor = resolve(relative[3]);
      if (
        moved &&
        anchor &&
        moved !== anchor &&
        ![moved, anchor].some((p) => p.kind === "sidebar" || p.kind === "navbar")
      ) {
        design.parts.splice(design.parts.indexOf(moved), 1);
        const offset = /below|after/.test(relative[2]) ? 1 : 0;
        design.parts.splice(design.parts.indexOf(anchor) + offset, 0, moved);
        return done(moved.id);
      }
    }
    if (selected && /^(?:remove|delete) (?:this|it|this section|the selected section)$/.test(s))
      return editSection(prior, selected.id, "remove");
    const content = copyRequest(input.trim());
    if (content) {
      const { subject, key, copy } = content;
      const main = /^(?:main|page|big|primary|top)$/i.test(subject ?? "");
      const destination =
        subject && !main
          ? resolve(subject.toLowerCase())
          : main || /headline|subtitle|subhead|tagline/.test(key)
            ? (pick(design, "hero") ?? pick(design, "masthead") ?? selected)
            : (selected ?? pick(design, "hero"));
      const quoted = /^(?:["“]([^"”]+)["”]|['‘]((?:[^’']|[’'](?=\p{L}))+)[’'])[.!?]?$/u.exec(copy);
      const value = (quoted?.[1] ?? quoted?.[2] ?? copy).trim();
      const ambiguous =
        !quoted &&
        (/^["“‘']/.test(copy) ||
          // A request for a rewrite describes the intent, not replacement
          // text. Quoting a literal like “Less” still opts in.
          /^(?:some(?:thing)?|anything|a little|an? (?:little|more|less|new|different|better|funnier|shorter|longer|catchy|punchier|friendlier|similar)|more|less|shorter|longer|bolder|lighter|simpler|clearer|friendlier|better|punchier|catchier|different|whatever|how|why|when|what|where)\b/i.test(
            copy,
          ) ||
          /\b(?:then|and (?:add|change|move|set|make|put|use|remove|edit|center|align))\b/i.test(copy) ||
          /^(?:\d+\s*px|larger|smaller|bold|italic|bigger|uppercase|lowercase|center|right|left)$/i.test(
            copy,
          ) ||
          copy.toLowerCase().match(namedColor)?.includes(copy.toLowerCase()));
      if (destination && !ambiguous) {
        const field =
          /^(?:title|heading|headline)$/.test(key) || (destination.kind === "button" && key === "text")
            ? "title"
            : key === "label"
              ? "label"
              : "text";
        if (value.length > (field === "title" ? 90 : field === "label" ? 45 : 2400))
          throw new FluidError("That " + key + " is too long. Try a shorter one.");
        destination[field] = value;
        return done(destination.id);
      }
    }
    if (
      /^(?:(?:please )?(?:make (?:it|this|the text|the page|the interface) (?:easier to read|more (?:legible|readable))|(?:improve|increase) readability))$/.test(
        s,
      )
    ) {
      design.theme.size = Math.min(32, Math.max(20, (design.theme.size ?? 16) + 2));
      design.theme.body = "sans";
      for (const part of design.parts) part.settings.density = "roomy";
      return done("page");
    }
    const size =
      /^(?:(?:bigger|larger|smaller)(?: (?:text|fonts?))?|make (?:the |all )?(?:body )?(?:text|type|fonts?|font size) (?:a (?:bit|little) )?(bigger|larger|smaller)|(?:increase|decrease) (?:the )?(?:body )?(?:font|text) size)$/.exec(
        s,
      );
    const pixels =
      /^(?:set|make|change) (?:the )?(?:body )?(?:text|font)(?: size)? (?:to )?(\d+) ?(?:px|pixels?)$/.exec(
        s,
      );
    if (size || pixels) {
      const next = pixels
        ? Number(pixels[1])
        : (design.theme.size ?? (design.theme.style === "journal" ? 19 : 16)) +
          (/decrease|smaller/.test(s) ? -2 : 2);
      if (next < 12 || next > 32) throw new FluidError("Use a text size between 12 and 32 pixels.");
      design.theme.size = next;
      return done("page");
    }
    if (
      !pick(design, "navbar") &&
      /^(?:make (?:the )?(?:nav(?:igation)? ?bar|header|navigation) (?:sticky|fixed)|pin (?:the )?(?:navbar|header|navigation))$/.test(
        s,
      )
    ) {
      const bar = insert(design, "navbar", { settings: { sticky: true } });
      return done(bar.id, "I added a navigation bar and pinned it.");
    }
  }
  const imagePart = placeImage(design, s);
  if (imagePart) return done(imagePart.id);
  if (prior) {
    const position = s.replaceAll("centre", "center").replace(/-/g, " ");
    if (
      /^(?:(?:use|set|switch to|make|apply|restore) (?:the )?)?(?:auto(?:matic)?|balanced|responsive|dynamic|alternat(?:e|ing))(?: the)?(?: (?:section|page|site|layout|text))* (?:alignment|alignments|layout|sections)$/.test(
        position,
      )
    ) {
      design.theme.align = position.includes("alternat") ? "alternate" : "auto";
      delete design.theme.mobilealign;
      for (const part of design.parts) {
        delete part.settings.align;
        delete part.settings.mobilealign;
      }
      return done("page");
    }
    // Accept a second mobile clause while leaving compound creative edits to
    // the planner. Moving the sidebar itself is a separate operation.
    if (
      !/\bhero layout\b/.test(position) &&
      /\b(?:align|aligned|alignment|center|centered)\b/.test(position)
    ) {
      const stripped = position
        .replace(expression, " ")
        .replace(
          /\b(?:align|aligned|alignment|center|centered|right|left|the|on|for|to|at|and|but|it|them|that|this|put|make|use|move|place|set|keep|only|just|my|all|page|whole|site|website|everywhere|everything|entire|layout|content|headings?|sections?|text|phones?|mobile|desktop|wide|narrow|screens?|small|large|devices?)\b/g,
          "",
        )
        .replace(/[ ,]/g, "");
      const kinds = kindsHere.filter(
        (k) =>
          !(k === "links" && position.includes("sections")) &&
          !(k === "article" && position.includes("text")),
      );
      if (!stripped && kinds.length <= 1) {
        const part = kinds.length
          ? pick(design, kinds[0], focus)
          : /\b(?:it|that|this)\b/.test(position) && !/\b(page|site|everything|website)\b/.test(position)
            ? target(design, focus)
            : undefined;
        if (kinds.length && !part) throw new FluidError("Add the " + kinds[0] + " first.");
        const dest = part?.settings ?? design.theme;
        let changed = false;
        const clauses = position.split(/(?:,|\band\b|\bbut\b)\s*/).filter(Boolean);
        for (const clause of clauses) {
          const edge = /\b(left|right|center)(?:ed)?\b/.exec(clause)?.[1] as Part["settings"]["align"];
          if (!edge) continue;
          const small = /\b(phones?|mobile|small|narrow)\b/.test(clause);
          const key = small ? "mobilealign" : "align";
          dest[key] = edge;
          if (!part) for (const p of design.parts) delete p.settings[key];
          if (!small && clauses.length === 1 && !/desktop|wide|large/.test(position)) {
            delete dest.mobilealign;
            if (!part) for (const p of design.parts) delete p.settings.mobilealign;
          }
          changed = true;
        }
        if (changed) return done(part?.id ?? "page");
      }
    }
    const likeness =
      /^(?:make (?:it|this|the (?:page|site|app)) (?:look|feel) like|style it like) (?:an? |the )?(.+)$/.exec(
        s,
      );
    // Restyle an existing app without regenerating its content. Require a
    // complete request so a longer brief can still describe other changes.
    const mood =
      /^(?:make (?:it|this|the (?:page|site|app|website))(?: (?:look|feel)(?: like)?)?|give me|use|apply|switch to) (?:more )?(?:an? |the )?('?(?:19)?90'?s|nineties|retro|geocities|web 1\.0|y2k|vaporwave|synthwave|cyberpunk|brutalist|art deco|minimalist|editorial|monochrome|bauhaus)(?:[- ]esque)?(?: (?:theme|style|look|feel|aesthetic|vibe|page|site|website))?$/.exec(
        s,
      );
    const exactLook = requestedLook(raw);
    const informal =
      exactLook ??
      (mood
        ? detectStyle(mood[1])
        : /^make (?:it|this) (?:more )?playful$/.test(s)
          ? "memphis"
          : likeness?.[1]);
    const named =
      /^(?:use|apply|try|switch to|change to|make it|set|give me) (?:the |a |an )?(.+?) (theme|style|look|aesthetic|palette|colors)$/.exec(
        informal ? "use the " + informal + " theme" : s,
      );
    const another =
      /^(?:try|use|give me|choose|show me|pick|switch to) (?:a different|a new|another) (palette|color scheme|theme|style|hero layout)$/.exec(
        s,
      )?.[1];
    if (another === "hero layout") {
      const hero = pick(design, "hero");
      if (!hero) throw new FluidError("Add a hero first.");
      const current =
        hero.settings.variant ?? preferredCover(design.theme.style, hasEdition(design)) ?? "split";
      const layouts: readonly string[] = hero.image
        ? heroLayouts
        : [
            "center",
            "editorial",
            "monument",
            "frame",
            "spine",
            "splitband",
            "window",
            "console",
            ...compositionIds,
          ];
      hero.settings.variant = layouts[(layouts.indexOf(current) + 1) % layouts.length];
      return done(hero.id);
    }
    if (
      another === "palette" ||
      another === "color scheme" ||
      /^(?:shuffle|refresh) (?:the )?(?:colors|palette)$/.test(s)
    ) {
      applyPalette(design.theme, nextPalette(design.theme, design.name));
      return done("page");
    }
    if (named && (named[2] === "palette" || named[2] === "colors")) {
      const choice = palettes.find((p) => p.label.toLowerCase() === named[1]);
      if (choice) {
        applyPalette(design.theme, choice);
        return done("page");
      }
    } else if (named || another === "theme" || another === "style") {
      const style = another
        ? styles[(styles.indexOf(design.theme.style) + 17) % styles.length]
        : (exactLook ?? styles.find((k) => styleNames[k].toLowerCase() === named?.[1] || k === named?.[1]));
      if (style) {
        const motion = design.theme.motion;
        const before = direction(design.theme.style);
        for (const part of design.parts) {
          if (
            (part.kind === "hero" && (another || part.settings.variant === before?.hero)) ||
            (part.kind === "navbar" && (another || part.settings.variant === before?.nav))
          )
            delete part.settings.variant;
        }
        design.theme = {
          style,
          align: design.theme.align ?? "auto",
          mobilealign: design.theme.mobilealign,
          ...(motion === undefined ? {} : { motion }),
        };
        return done("page", undefined, true);
      }
    }
    const chosenPattern = patterns.find((p) => new RegExp("\\b" + p + " (?:pattern|background)$").test(s));
    if (chosenPattern && /^use (?:the |a |an )?\w+ (?:pattern|background)$/.test(s)) {
      design.theme.pattern = chosenPattern;
      return done("page");
    }
    if (/^(?:(?:make|switch|set|change|use) (?:the )?)?hero layout (?:to )?\w+$/.test(s)) {
      const requested = s
        .replace("panoramic", "panorama")
        .replace("arched", "arch")
        .replace("circular", "circle")
        .replace("reversed", "reverse");
      const layout = heroLayouts.find((key) => new RegExp("\\b" + key + "\\b").test(requested));
      const hero = pick(design, "hero");
      if (layout && hero) {
        hero.settings.variant = layout;
        return done(hero.id);
      }
    }
  }
  if (/\bpages\b/.test(s) && /gallery/.test(s) && /guest ?book/.test(s)) {
    for (const kind of ["navbar", "hero", "gallery", "guestbook"] as const) {
      if (!design.parts.some((p) => p.kind === kind)) insert(design, kind);
    }
    return done("page", onePage);
  }
  if (/\b3d\b/.test(s) && /carousel|slider|gallery/.test(s)) {
    const part = pick(design, "gallery", focus) ?? insert(design, "gallery");
    part.settings.variant = "slider";
    return done(part.id, sliderNote);
  }
  if (/form/.test(s) && /\b(send|sends|email|submit|external|server)\b/.test(s) && !/site|page/.test(s)) {
    const part = pick(design, "form", focus) ?? insert(design, "form");
    configure(part, s);
    return done(part.id, localForm);
  }
  const renamed = rename(s, raw);
  if (prior && renamed) {
    const part = pick(design, renamed.kind, focus);
    if (!part) throw new FluidError("Add the " + renamed.kind + " first.");
    part.title = renamed.value;
    if (part.label && part.kind !== "guestbook") delete part.label;
    return done(part.id);
  }
  const remove = /^(?:remove|delete|hide|take out|get rid of) (?:the |my |this |a |an )?(.+)$/.exec(s);
  if (
    prior &&
    remove &&
    /^(?:(?:hero )?(?:photo|image|picture) from (?:the )?hero|hero (?:photo|image|picture))$/.test(remove[1])
  ) {
    const hero = pick(design, "hero");
    if (!hero) return null;
    setPartImage(hero);
    delete hero.settings.crop;
    return done(hero.id);
  }
  if (
    remove &&
    matches.length === 1 &&
    (remove[1] === matches[0].name || remove[1] === matches[0].name + " section")
  ) {
    const part = pick(design, kindsHere[0], focus);
    if (!part) throw new FluidError("I couldn’t find that part on this page.");
    return editSection(design, part.id, "remove");
  }
  const moveImage = /\b(move|put|swap|switch|bring|replace|change|set|use)\b/.test(s);
  const imageMention = /\b(photo(?:graph)?|image|picture|item)s?\b/.test(s);
  if (prior && moveImage && imageMention && !/\bhero\b/.test(s)) {
    const numbers = [
      ...s.matchAll(
        /\b(first|second|third|fourth|fifth|sixth|last)\b|(?:image|photo|picture|item)\s*#?(\d+)/g,
      ),
    ];
    if (numbers.length) {
      const gallery = kindsHere.includes("cards")
        ? pick(design, "cards", focus)
        : (pick(design, "gallery", focus) ?? pick(design, "cards", focus));
      if (!gallery) return null;
      const position = (m: RegExpMatchArray) =>
        m[2]
          ? Number(m[2]) - 1
          : m[1] === "last"
            ? gallery.items.length - 1
            : ["first", "second", "third", "fourth", "fifth", "sixth"].indexOf(m[1]);
      const n = position(numbers[0]);
      if (!gallery.items[n]) throw new FluidError("I couldn’t find that gallery image.");
      if (/\bswap|switch\b/.test(s)) {
        const to = numbers[1] ? position(numbers[1]) : /first 2/.test(s) ? 1 : -1;
        if (!gallery.items[to]) return null;
        [gallery.items[n], gallery.items[to]] = [gallery.items[to], gallery.items[n]];
        return done(gallery.id);
      }
      if (/^move|^bring|^put/.test(s)) {
        const to = numbers[1]
          ? position(numbers[1])
          : /\bend|bottom|last$/.test(s)
            ? gallery.items.length - 1
            : /top|first$/.test(s)
              ? 0
              : -1;
        if (!gallery.items[to] || /\bbefore|after\b/.test(s)) return null;
        const [item] = gallery.items.splice(n, 1);
        gallery.items.splice(to, 0, item);
        return done(gallery.id);
      }
      const art = assetFor(s);
      if (art && !/\bcaption|title|rename\b/.test(s)) {
        gallery.items[n].image = art;
        return done(gallery.id);
      }
    }
  }
  if (
    /\bhero\b/.test(s) &&
    (imageMention || /artwork|illustration/.test(s)) &&
    !/\b(web)?site|page|caption|title|text|layout|gallery|and\b/.test(s)
  ) {
    const art = assetFor(s);
    if (art && /^(?:use|give|set|swap|change|add|replace|put|make)/.test(s)) {
      const hero = pick(design, "hero") ?? insert(design, "hero");
      setPartImage(hero, art);
      if (/\bwide\b/.test(s)) {
        hero.settings.variant = "stack";
        hero.settings.crop = "wide";
      }
      return done(hero.id);
    }
  }
  if (
    prior &&
    /\b(pattern|background)\b/.test(s) &&
    matches.every((m) => m.name === "grid") &&
    !/except|only|also| and /.test(s)
  ) {
    const pattern = /plain|reset|remove|clear|no pattern/.test(s)
      ? "plain"
      : /dot/.test(s)
        ? "dots"
        : /grid/.test(s)
          ? "grid"
          : /star/.test(s)
            ? "stars"
            : /strip/.test(s)
              ? "stripes"
              : /paper/.test(s)
                ? "paper"
                : /sunset|gradient/.test(s)
                  ? "sunset"
                  : null;
    if (pattern && !s.match(namedColor)) {
      design.theme.pattern = pattern;
      return done("page");
    }
  }

  if (/^(?:add|insert|create|make|change|set|point|link)\b/.test(s) && kindsHere.includes("button")) {
    const jump = /\b(?:jump|scroll|link|point|go)(?:s|ing)?(?: (?:the |this )?button)? to (?:the )?/.exec(s);
    const to = jump ? mentions(s.slice(jump.index + jump[0].length)) : [];
    if (jump && to.length === 1 && !/named|called|says|label/.test(s)) {
      const destination = pick(design, to[0].kind, focus);
      if (!destination || ["navbar", "sidebar"].includes(destination.kind)) return null;
      const action = /^(?:add|insert|create)/.test(s)
        ? insert(design, "button")
        : (pick(design, "button", focus) ?? insert(design, "button"));
      Object.assign(action.settings, { variant: "jump", destination: destination.id });
      if (action.title === "Open a note")
        action.title = "Go to " + (destination.label || destination.title).slice(0, 80);
      return done(action.id);
    }
    const copy = raw.match(
      /\bbutton (?:that |to )?(opens?|shows?|reveals?) (?:the message |a dialog (?:saying |with )?)?["“](.+?)["”]$/i,
    );
    if (copy) {
      const action = /^(?:add|insert|create)/.test(s)
        ? insert(design, "button")
        : (pick(design, "button", focus) ?? insert(design, "button"));
      action.settings.variant = copy[1].toLowerCase().startsWith("reveal") ? "reveal" : "dialog";
      delete action.settings.destination;
      action.text = copy[2];
      return done(action.id);
    }
  }
  const simple = s
    .replace(expression, " ")
    .replace(namedColor, " ")
    .replace(
      /\b(?:add|put|include|insert|create|give|me|make|a|an|to|my|the|with|and|then|on|at|in|it|please|some|section|expandable|collapsible|working|functional|interactive|responsive|mobile|left|right|sticky|fixed|pinned|floating|pill|shaped|numbered|toolbar|that|can|be|by|filter|filters|filtered|filterable|genre|search|searchable|top|bottom|for|tall|wide|high|px|pixels?|height|width|\d+(?:px)?)\b/g,
      " ",
    )
    .replace(/[\s,+&.-]/g, "");
  const adding =
    kindsHere.length &&
    !simple &&
    (/^(add|give|include|put in|insert|create)\b/.test(s) || !prior || matches[0]?.index === 0);
  if (adding && !/\b(web)?site\b|home ?page/.test(s.replace(expression, " "))) {
    if (!prior) design.theme.style = starterStyle(kindsHere[0]);
    let last!: Part;
    for (const kind of kindsHere) {
      const exists = design.parts.find((p) => p.kind === kind);
      last =
        exists && kind === "gallery" && /carousel|slider|filter|search/.test(s)
          ? exists
          : insert(design, kind);
      if (!prior && kind === "hero" && kindsHere.length === 1) last.image = "studio";
      configure(last, s);
      if (kindsHere.length === 1) {
        if (prior && last !== exists && !/\b(?:at|on) the bottom\b/.test(s)) positionChart(design, last);
        const value = s.match(namedColor)?.[0];
        if (value) last.settings.background = hex(value);
        const length = s.match(/(\d+)\s*(?:px|pixels?)/);
        if (length)
          last.settings[kind === "sidebar" || s.includes("wide") ? "width" : "height"] = Number(length[1]);
      }
    }
    return done(last.id);
  }
  if (!prior) return null;

  if (
    /^(?:make (?:it|this) |go )(?:dark|light)$/.test(s) ||
    /^(?:(?:switch|change|turn|go|make|use|enable|set)(?: it)?(?: to| on)? (?:a |the )?)?(?:dark|light) (?:mode|theme)(?: but keep the (?:header|navbar) (?:as )?white)?$/.test(
      s,
    )
  ) {
    setColorMode(design.theme, s.includes("dark"));
    const navbar = pick(design, "navbar");
    if (navbar && /(?:header|navbar) (?:as )?white/.test(s)) navbar.settings.background = "#ffffff";
    return done("page", undefined, true);
  }

  const font = detectFont(s);
  if (
    (/\b(headings?|headers?|titles?|body)\b/.test(s) ||
      /^(?:use|apply) (?:a |the )?(?:serif|sans[- ]?serif|monospace|mono|pixel|handwriting) (?:font|typeface)$/.test(
        s,
      )) &&
    /font|typeface|serif|mono|sans|cursive|handwrit|classic|pixel/.test(s) &&
    !/navbar/.test(s) &&
    font
  ) {
    if (/headings?|headers?|titles?/.test(s)) design.theme.heading = font;
    else design.theme.body = font;
    return done("page");
  }

  if (
    /^(?:make |turn )?(?:it|this|that)(?: a bit)? (?:larger|bigger|smaller|wider|taller)$/.test(s) &&
    (!focus || focus === "page")
  ) {
    throw new FluidError("Which part should I resize? Try its title or section name.");
  }

  // Only use a fast style edit if all modifiers are understood. In particular,
  // "make it navy and change the headline" must never silently drop the copy.
  const modifiers = s.replace(expression, " ");
  const remainder = modifiers
    .replace(namedColor, " ")
    .replace(
      /\b(?:make|change|set|put|turn|move|use|give|me|show|add|edit|adjust|keep|apply|switch|the|this|that|its|it|a|an|my|your|just|only|to|as|with|at|and|on|of|by|for|but|in|page|site|theme|section|website|sticky|pinned|fixed|pin|unpin|floating|pill|shaped|numbered|toolbar|top|bottom|left|right|center|side|a bit|bigger|larger|smaller|wider|narrower|taller|height|width|tall|wide|high|px|pixels?|\d+(?:px)?|columns?|phones?|mobile|desktop|spacing|padding|radius|round|rounded|corners?|size|foreground|background|ink|accent|colou?rs?|heading|headline|title|label|text|type|font|typeface|serif|sans|cursive|mono|classic|handwriting|pixel|pattern|searchable|search|filters?|filterable|filtered|genre|list|layout|view|crop|square|portrait|original|slideshow|masonry|star|disc|flower|waves|bolt|heart|camera|compass|none|icon|enable|disable|remove|hide|not|stop|no|without)\b/g,
      " ",
    )
    .replace(/[\s,+&.-]/g, "");
  const textColor = /\b(?:heading|headline|title|label|text|font|type|ink|foreground)\b/.test(s);
  const selected =
    kindsHere.length === 1
      ? pick(design, kindsHere[0], focus)
      : !kindsHere.length && /\b(it|that|this|its)\b/.test(s)
        ? target(design, focus)
        : undefined;
  if (
    selected &&
    !remainder &&
    !/\b(?:change|set) (?:the )?(?:headline|heading|title|label) to (?!#|[a-z]+$)/.test(s)
  ) {
    const st = selected.settings;
    const before = JSON.stringify(selected);
    const number = s.match(/(\d+)\s*(?:px|pixels?)\b/);
    const colors = s.match(namedColor);
    if (colors?.length === 1 && !/also|except|gradient|border|shadow|link|logo/.test(modifiers)) {
      st[textColor ? "ink" : /\baccent\b/.test(s) ? "accent" : "background"] = hex(colors[0]);
    }
    if (number) {
      const key = /spacing|padding/.test(s)
        ? "spacing"
        : /radius|round/.test(s)
          ? "radius"
          : /font|text size/.test(s)
            ? "size"
            : /width|wide/.test(s) || selected.kind === "sidebar"
              ? "width"
              : "height";
      st[key] = Number(number[1]);
    }
    const cols = s.match(/(\d+) (?:gallery |card |desktop )?columns?/);
    if (cols && !/columns? (?:on |for )?(?:mobile|phone)/.test(s.slice(cols.index))) st.columns = +cols[1];
    const mobile = s.match(/(\d+) (?:columns? )?(?:on |for )?(?:mobile|phone)/);
    if (mobile) st.mobile = +mobile[1];
    if (/wider|narrower/.test(s)) st.width = (st.width ?? 248) + (s.includes("wider") ? 56 : -56);
    if (/larger|bigger|smaller/.test(s)) st.size = (st.size ?? 24) + (s.includes("smaller") ? -4 : 4);
    if (/taller/.test(s)) st.height = (st.height ?? 72) + 16;
    if (/font|typeface/.test(s) && font) st.font = font;
    if (/\b(left|right|center) align|center the/.test(s))
      st.align = s.includes("center") ? "center" : s.includes("right") ? "right" : "left";
    configure(selected, s);
    if (/remove|hide|disable/.test(s)) {
      if (/search/.test(s)) st.search = false;
      if (/filter/.test(s)) st.filter = false;
    }
    if (JSON.stringify(selected) === before && colors?.length === 1 && /^make (it|that) [a-z#0-9]+$/.test(s))
      return done(selected.id);
    if (JSON.stringify(selected) !== before && !/rename|write|caption|except|called|named/.test(s))
      return done(selected.id);
  }
  const colors = s.match(namedColor);
  if (
    !kindsHere.length &&
    colors?.length === 1 &&
    !remainder &&
    /theme|background|page|site|accent|text|foreground|ink/.test(s) &&
    !/gradient|border|shadow/.test(s)
  ) {
    design.theme[s.includes("accent") ? "accent" : textColor ? "ink" : "background"] = hex(colors[0]);
    return done("page");
  }
  if (/^(?:use|switch to|set|change) (?:the )?(?:font|typeface) (?:to )?/.test(s)) {
    design.theme.heading = design.theme.body = font ?? "grotesk";
    return done(
      "page",
      font &&
        /space grotesk|dm sans|serif|space mono|caveat|fraunces|vt323|archivo black|bebas|barlow|righteous|unbounded|outfit|cormorant|lora|plex|silkscreen|bungee|pacifico|syne|newsreader|chakra petch|rowdies|yeseva|bodoni moda|black ops|shrikhand|special elite|fredoka|sora|alegreya sans/.test(
          s,
        )
        ? undefined
        : "I used the closest built-in typeface. Custom font files aren’t available.",
    );
  }
  if (
    /^(?:disable|stop|remove|turn off|enable|turn on) (?:all )?(?:motion|animations?|transitions?)$/.test(s)
  ) {
    design.theme.motion = /enable|turn on/.test(s);
    return done("page");
  }
  return null;
}

export function assetFor(subject: string): ImageId | undefined {
  const query = subject.toLowerCase();
  const words = new Set(query.split(/[^a-z]+/));
  const exact = assetIds.find((key) => words.has(key) && !["form", "stack"].includes(key));
  const subjects = subjectImages(query);
  if (
    subjects.length &&
    (!exact || (!subjects.includes(exact) && ["ride", "cream", "club", "bar"].includes(exact)))
  )
    return subjects[0];
  if (exact) return exact;
  const hints: [RegExp, ImageId][] = [
    [/\bpupp(y|ies)\b|corgi/, "puppy"],
    [/pastr|bread|baker/, "bakery"],
    [/jazz|brass/, "trumpet"],
    [/sneaker|running shoe|shoes/, "trainers"],
    [/shirt|hangers|fashion/, "clothes"],
    [/leather|purse/, "bag"],
    [/restaurant|diner/, "bistro"],
    [/waterfall|jungle/, "falls"],
    [/desert|sand/, "dunes"],
    [/computer|monitor/, "workstation"],
    [/coast|beach|ocean|seascape|\bsea\b/, "cove"],
    [/forest|woodland|trees?/, "mist"],
    [/mountain|alps|peak/, "alpine"],
    [/flower|botanic|garden/, "bouquet"],
    [/building|architect/, "courtyard"],
    [/pottery|ceramic|clay/, "vessels"],
    [/geometry|geometric|bauhaus/, "form"],
    [/book|journal/, "folio"],
    [/vinyl|record/, "vinyl"],
    [/cassette/, "tape"],
    [/sky|planet|space/, "saturn"],
    [/abstract/, "strata"],
  ];
  return hints.find(([test]) => test.test(query))?.[1];
}

// Exact allowlisted captions only. No supplied string is ever used as a URL.
function placeImage(design: Design, s: string): Part | undefined {
  const match = /^(?:add|use) the ([a-z0-9-]+) image(?: (?:for|to) .+)?$/.exec(s);
  if (!match) return;
  const image = assetIds.find((id) => id === match[1]);
  if (!image) return;
  const place = imagePlaces(design).find((entry) => entry.prompt(image).toLowerCase() === s);
  if (!place) return;
  const { part } = place;
  if (!part) return insert(design, "image", { title: imageLabel(image), image });
  if (place.group) {
    part.items.push({ title: images[image].alt, image });
  } else {
    setPartImage(part, image);
  }
  return part;
}
