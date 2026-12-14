import { insert, music, start, target } from "./catalog.ts";
import {
  FluidError,
  kinds,
  validateEdit,
  type Design,
  type Edit,
  type Font,
  type Kind,
  type Part,
  type Style,
} from "./design.ts";
import { assetIds, type ImageId } from "./images.ts";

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
};
const aliases = new Map<string, Kind>(
  Object.entries<Kind>({
    "nav bar": "navbar",
    "navigation bar": "navbar",
    nav: "navbar",
    header: "navbar",
    menu: "navbar",
    navigation: "navbar",
    "side bar": "sidebar",
    "side panel": "sidebar",
    "side menu": "sidebar",
    "guest book": "guestbook",
    wall: "guestbook",
    "photo gallery": "gallery",
    "image gallery": "gallery",
    carousel: "gallery",
    slider: "gallery",
    photos: "gallery",
    photoset: "gallery",
    "hero section": "hero",
    intro: "hero",
    banner: "hero",
    about: "article",
    bio: "article",
    paragraph: "article",
    text: "article",
    "contact form": "form",
    contact: "form",
    newsletter: "form",
    "signup form": "form",
    "booking form": "form",
    "pricing table": "pricing",
    "pricing plans": "pricing",
    prices: "pricing",
    events: "schedule",
    "event schedule": "schedule",
    "event calendar": "schedule",
    chart: "dashboard",
    statistics: "stats",
    "to do list": "tasks",
    todo: "tasks",
    "task list": "tasks",
    checklist: "tasks",
    "music player": "playlist",
    player: "playlist",
    mixtape: "playlist",
    reviews: "cards",
    projects: "cards",
    card: "cards",
    "project cards": "cards",
    grid: "cards",
    recipes: "cards",
    "faq section": "faq",
    accordion: "faq",
    questions: "faq",
    "countdown timer": "countdown",
    photo: "image",
    picture: "image",
    "announcement bar": "ticker",
    marquee: "ticker",
    survey: "poll",
    sections: "links",
  }),
);
for (const kind of kinds) aliases.set(kind, kind);

const expression = new RegExp(
  "\\b(" + [...aliases.keys()].sort((a, b) => b.length - a.length).join("|") + ")\\b",
  "g",
);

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

export function detectStyle(input: string): Style | undefined {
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
  if (part.kind === "gallery" || part.kind === "cards") {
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
    if (part.kind === "gallery" && /masonry/.test(s)) part.settings.variant = "masonry";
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

// Only parse edits whose meaning we can establish. Leave creative copy, combined
// briefs and new subjects to the structured model, including initial site creation.
export function directEdit(input: string, prior: Design | null, focus = ""): Edit | null {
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
  const matches = mentions(s);
  const kindsHere = [...new Set(matches.map((m) => m.kind))];
  const done = (id: string, note?: string) => {
    if (JSON.stringify(prior) === JSON.stringify(design))
      throw new FluidError("That’s already on the page. Try changing its style or content.");
    if (design.name === "Untitled" && design.parts.length) {
      const first = design.parts[0];
      design.name = first.kind === "navbar" ? "Navigation" : first.title;
    }
    return validateEdit(design, id, note);
  };
  if (!s) throw new FluidError("Describe a website or an edit first.");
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
  if (
    /^(remove|delete|hide|take out|get rid of)\b/.test(s) &&
    kindsHere.length === 1 &&
    !/sticky|pinned|fixed|icon|filter|image from|search|links? (?:to|from)|background|animation|text from/.test(
      s,
    )
  ) {
    const part = pick(design, kindsHere[0], focus);
    if (!part) throw new FluidError("I couldn’t find that part on this page.");
    if (design.parts.length === 1)
      throw new FluidError("That’s the last section. Use New design to start with a blank page.");
    const linked = design.parts.filter((p) => p.settings.destination === part.id);
    if (linked.length)
      throw new FluidError(
        "The button “" + linked[0].title + "” leads here. Remove it or point it to another section first.",
      );
    design.parts.splice(design.parts.indexOf(part), 1);
    return done("page");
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
      hero.image = art;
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
  if (adding && !/\b(web)?site|home ?page/.test(s)) {
    let last!: Part;
    for (const kind of kindsHere) {
      const exists = design.parts.find((p) => p.kind === kind);
      last =
        exists && kind === "gallery" && /carousel|slider|filter|search/.test(s)
          ? exists
          : insert(design, kind);
      configure(last, s);
      if (kindsHere.length === 1) {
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

  if (/(?:dark|light) (?:mode|theme)/.test(s)) {
    design.theme = { ...design.theme, style: s.includes("dark") ? "night" : "studio" };
    delete design.theme.background;
    delete design.theme.ink;
    delete design.theme.pattern;
    const navbar = pick(design, "navbar");
    if (navbar && /(?:header|navbar) (?:as )?white/.test(s)) navbar.settings.background = "#ffffff";
    return done("page");
  }

  const font = detectFont(s);
  if (
    /\b(headings?|headers?|titles?|body)\b/.test(s) &&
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

  const selected =
    kindsHere.length === 1
      ? pick(design, kindsHere[0], focus)
      : !kindsHere.length && /\b(it|that|this|its)\b/.test(s)
        ? target(design, focus)
        : undefined;
  if (selected) {
    const st = selected.settings;
    const before = JSON.stringify(selected);
    const number = s.match(/(\d+)\s*(?:px|pixels?)\b/);
    const colors = s.match(namedColor);
    if (colors?.length === 1 && !/also|except|gradient|border|shadow|link|logo/.test(s)) {
      st[/text colou?r|font colou?r|type colou?r|foreground/.test(s) ? "ink" : "background"] = hex(colors[0]);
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
    /theme|background|page|site|accent/.test(s) &&
    !/gradient|border|shadow/.test(s)
  ) {
    design.theme[s.includes("accent") ? "accent" : "background"] = hex(colors[0]);
    return done("page");
  }
  if (/^(?:use|switch to|set|change) (?:the )?(?:font|typeface) (?:to )?/.test(s)) {
    design.theme.heading = design.theme.body = font ?? "grotesk";
    return done(
      "page",
      font && /space grotesk|dm sans|serif|space mono|caveat|fraunces|vt323|archivo black/.test(s)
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
  if (exact) return exact;
  const hints: [RegExp, ImageId][] = [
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
