import { contrast, mix } from "../colors.ts";
import { colorNames, hex } from "../edits.ts";
import { insert } from "../catalog.ts";
import { MAX_SECTIONS, type Design, type Kind } from "../design.ts";
import { settingImages } from "../subjects.ts";
import { featureSource } from "../feature.ts";
import { eventDate } from "../programme.ts";
import { finishSite, strongPair } from "./website.ts";
import { artDirect } from "./imagery.ts";
import { wantsApp } from "./applications.ts";

const site =
  /\b(?:web\s?site|site|storefront|home\s?page|landing\s?page|brand page|portfolio|fan\s?site|shop|club|bakery|caf[eé]|restaurant|venue|festival)\b/i;
const exact =
  /\b(?:(?:only|just|exactly) (?:include |add |show |use |build |make )?(?:the |a |one )?(?:hero|section|menu|pricing|form|gallery|navbar|header|footer|table|sidebar|calendar|faq|list|[1-9] |these|those|following)|(?:one|single) section|nothing else|no other (?:content|sections?)|(?:blank|empty) (?:page|canvas)|no more than|[1-9] (?:sections?|components?))\b/i;
const publication = /\b(?:journal|newspaper|gazette|blog|magazine|publication|invitation)\b/i;
const noHeader =
  /\b(?:no|without|skip|remove|omit|exclude|hide|don't (?:add|include|use)|do not (?:add|include|use)) (?:an? |the |any )?(?:web ?site|home ?page|landing page|navigation|menu|nav(?: ?bar)?|header|hero|intro|cover|banner|footer)\b/i;
// Distinguish a whole experience from a component about the same subject.
// This never runs on edits. Curated templates, named galleries and tools
// keep their own opening structure.
export function brandedPage(prompt: string) {
  return (
    site.test(prompt) &&
    !exact.test(prompt) &&
    !/\b(?:just|only) (?:the )?(?:tools|widgets|calculator|app|tracker|components?|interface|chart)\b/i.test(
      prompt,
    ) &&
    !publication.test(prompt) &&
    !noHeader.test(prompt) &&
    !wantsApp(prompt)
  );
}

export function subscription(prompt: string) {
  return /\b(?:memberships?|subscriptions?|pricing (?:table|plans?|cards?|tiers?)|billing (?:periods?|plans?)|per (?:month|year))\b/i.test(
    prompt,
  );
}

const passes =
  /\b(?:ticket(?:s| prices?| pricing| rates?)?|admission|day pass(?:es)?|entry (?:fees?|cost)|per visit|drop[- ]in(?:s| prices?)?)\b/i;
export function singleVisit(prompt: string) {
  return (
    passes.test(prompt) &&
    !subscription(prompt) &&
    !/\b(?:annual|monthly|season|recurring|yearly)\b/i.test(prompt)
  );
}

export function eventListings(prompt: string) {
  return (
    !wantsApp(prompt) &&
    !/\b(?:weekly (?:calendar|planner|board|view)|plan my week|drag|reschedule|editable timetable)\b/i.test(
      prompt,
    ) &&
    /\b(?:upcoming|next|group|weekly|club|events?|scheduled?|classes|line[ -]?up|shows|races)\b/i.test(
      prompt,
    ) &&
    /\b(?:rides|runs|outings|gigs|hikes|tours|events?|performances|sessions|meets?|meetups?|clubs?|lessons|classes|line[ -]?up|shows|gatherings|races|screenings)\b/i.test(
      prompt,
    )
  );
}

export function requestKind(kind: Kind, prompt: string): Kind {
  if (kind === "weekly" && eventListings(prompt)) return "schedule";
  if (kind === "menu" && subscription(prompt) && !/\b(?:menu|restaurant|food|drinks?)\b/i.test(prompt))
    return "pricing";
  if (
    kind === "hours" &&
    /\b(?:hours (?:of work|worked|billed|logged)|(?:billable|logged|work) hours)\b/i.test(prompt) &&
    !/\b(?:opening|business|store) hours\b/i.test(prompt)
  )
    return "timesheet";
  return kind;
}

export function pageGuidance(prompt: string, choices: Kind[]) {
  const advice = [];
  if (brandedPage(prompt))
    advice.push(
      "For this site, start with a navbar using the exact brand name, then a hero. End with a short footer. Keep navigation labels to 1–3 words. In the hero, use a concrete headline of 2–6 words, an optional label (short descriptive kicker about place or category, never Home or Hero), a specific lead of 1–2 short sentences, and the most relevant image unless asked otherwise. Honor supplied wording verbatim. The first content section is the main action.",
    );
  if (eventListings(prompt) && choices.includes("schedule"))
    advice.push(
      "For upcoming events use schedule with 4–5 outings or shows unless a count was specified. Use distinct names and consistent units. Prefer km for distances unless context suggests otherwise. Put the day and time in meta. Use tag for a short pace, genre or category. Give a meeting place and useful specifics in text.",
    );
  if (brandedPage(prompt) && choices.includes("faq"))
    advice.push(
      "Use 4–5 practical questions and concise, specific answers in an FAQ unless a count was specified. Give it a brief introduction. Never invent contact details.",
    );
  if (subscription(prompt) && choices.includes("pricing"))
    advice.push(
      "Memberships and subscriptions use pricing. Use monthly amounts, /year for annual prices and /visit for single or drop-in prices. Never multiply a single visit or entry into a subscription. Products are one-off purchases.",
    );
  if (singleVisit(prompt) && choices.includes("pricing"))
    advice.push(
      "Admission prices are one-off. Use one price per option, for example $12 / visit, never per month.",
    );
  if (choices.includes("poll"))
    advice.push("A poll needs a clear question in title or text. Give short answers as row titles.");
  if (choices.includes("team"))
    advice.push("Team portraits use initials automatically. Leave their image fields empty.");
  if (choices.some((k) => ["calendar", "countdown", "schedule", "dashboard"].includes(k)))
    advice.push(
      "Today is " + new Date().toISOString().slice(0, 10) + " UTC. Put upcoming events in the future.",
    );
  if (choices.includes("dashboard") && wantsApp(prompt))
    advice.push(
      "Show real controls and coherent sample data. A dashboard already contains selectable totals and a chart. Follow with the underlying records in a searchable table if needed. Keep names, totals, units, dates and periods consistent.",
    );
  return advice.join("\n");
}

// Resolve explicit colour roles deterministically. Leave looser requests
// ("a green summer", "in a forest") to the planner. Compound names count
// as one hue, and constraint checks still run over the final document.
const hues: Record<string, string> = {
  ...colorNames,
  gold: "#e3b34d",
  "midnight blue": "#0c1831",
  "forest green": "#164734",
  "butter yellow": "#fff1b4",
  "deep navy": "#10243a",
  "navy blue": "#102348",
  "sky blue": "#79c5ed",
  "olive green": "#515d38",
  "burnt orange": "#bb441e",
  "royal blue": "#183ec1",
  "deep teal": "#0b4143",
  "warm amber": "#ffbe52",
  "hot pink": "#ff4199",
  "mustard yellow": "#e0ab30",
  "sea green": "#0a634b",
  "off white": "#faf8f2",
  "sage green": "#a6b79a",
  "ice blue": "#e3f2f9",
  "dark green": "#0f392b",
  "dark blue": "#11204a",
  "deep purple": "#391c5c",
  "soft pink": "#fad6e4",
};
const hue =
  "(?:#[a-f0-9]{6}|#[a-f0-9]{3}|" +
  Object.keys(hues)
    .sort((a, b) => b.length - a.length)
    .join("|") +
  ")";
const onPaper = new RegExp(
  "(?:^|\\s)(" +
    hue +
    ") (?:text|type|typography|lettering|headings?|headlines?|ink) on (?:a |an )?(" +
    hue +
    ")\\b",
  "i",
);
const withInk = new RegExp(
  "(?:^|\\s)(" +
    hue +
    ")(?: background| paper)?(?: with| and|,) (?:bold |contrasting )?(" +
    hue +
    ") (?:text|type|typography|lettering|headings?|headlines?|ink)\\b",
  "i",
);
const twoTone = new RegExp(
  "(?:^|\\buse |\\busing |\\bin |\\bmake it |\\bpalette (?:of )?|\\bcolors? (?:of )?|[.!?]\\s+)(" +
    hue +
    ") (?:and|with|&) (" +
    hue +
    ")(?: (?:palette|theme|colors?|colour scheme))?(?:[.!?]|$)",
  "i",
);
function respectRoles(design: Design, prompt: string) {
  const s = prompt
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/([a-z])-([a-z])/g, "$1 $2");
  const reverse = onPaper.exec(s);
  const pair = reverse ? [reverse[0], reverse[2], reverse[1]] : withInk.exec(s);
  if (!pair) {
    const mono =
      /\b(black and white|white and black|monochrome)\b/.test(s) &&
      !/\b(?:photographs?|photos?|photography|pictures?|images?) (?:in )?(?:black and white|monochrome)|(?:black and white|monochrome) (?:photographs?|photos?|photography|pictures?|images?)\b/.test(
        s,
      );
    if (mono && !/\b(?:except|only the|section|footer) (?:with|has|on|in)\b/.test(s)) {
      const negative = contrast(design.theme.background ?? "#ffffff", "#ffffff") > 4.5;
      design.theme.background = negative ? "#101010" : "#faf9f6";
      design.theme.ink = negative ? "#faf9f6" : "#101010";
      if (
        !/\b(?:accent|pop of|touch of|with|hint of|splash of|detail|highlight)\s+(?:\w+\s+)?(?:blue|cobalt|amber|orange|red|pink|green|violet|yellow|gold|lime|teal|purple|silver)\b|#[a-f0-9]{3,6}\b/.test(
          s,
        )
      )
        design.theme.accent = design.theme.ink;
      return;
    }
    const colors = twoTone.exec(s);
    if (!colors || /\b(?:background|text|highlight|accent|headings?|button|except)\b/.test(s)) return;
    const [a, b] = colors.slice(1).map((name) => hues[name] ?? hex(name));
    if (brandedPage(prompt) && !wantsApp(prompt) && strongPair(design.theme, a, b)) return;
    if (contrast(a, b) < 4.5) return;
    const invert =
      design.theme.background && contrast(design.theme.background, b) < contrast(design.theme.background, a);
    const bg = invert ? b : a,
      fg = invert ? a : b;
    design.theme.background = bg;
    design.theme.ink = fg;
    design.theme.accent = mix(bg, fg, 91);
    return;
  }
  if (/\b(?:only|except|section|footer|button|navbar|banner|header) (?:with|has|on|in)\b/.test(s)) return;
  const [bg, fg] = pair.slice(1).map((name) => hues[name] ?? hex(name));
  if (contrast(bg, fg) >= 4.5) {
    design.theme.background = bg;
    if (/\b(?:type|typography|lettering|headings?|headlines?)\b/.test(pair[0])) {
      design.theme.headingColor = fg;
      const neutral = contrast(bg, "#fffaf1") >= 4.5 ? "#fffaf1" : "#1a1820";
      design.theme.ink = contrast(bg, neutral) >= 4.5 ? neutral : fg;
    } else design.theme.ink = fg;
    if (!/\b(?:accent|highlight)\b/.test(s)) design.theme.accent = fg;
  }
}

// Move generated example dates together by whole weeks, so weekends stay
// weekends. Never rewrite a date the visitor specified, or a past archive.
function refreshExamples(design: Design, prompt: string, today: Date) {
  if (
    !/\b(?:upcoming|next|future|coming soon|this week)\b/i.test(prompt) ||
    /\b(?:19\d\d|20\d\d|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2}(?:st|nd|rd|th)|past|archive|historical|previous|last week)\b|\d+[/.-]\d+/i.test(
      prompt,
    )
  )
    return;
  const day = 86400000;
  for (const part of design.parts) {
    if (!["calendar", "schedule"].includes(part.kind) || !part.items.length) continue;
    const stamps = part.items.map((row) => eventDate(row.meta ?? ""));
    const dates = stamps.map((stamp) => stamp.utc ?? NaN);
    const midnight = Date.parse(today.toISOString().slice(0, 10));
    if (!dates.every((d) => d < midnight)) continue;
    const shift = Math.ceil((midnight + day - Math.min(...dates)) / (7 * day)) * 7 * day;
    const next = dates.map((date, index) => {
      const ymd = new Date(date + shift).toISOString().slice(0, 10);
      if (part.kind === "calendar") return ymd;
      return [ymd, stamps[index].time].filter(Boolean).join(" · ");
    });
    if (next.every((s) => s.length <= 65))
      part.items.forEach((row, i) => {
        row.meta = next[i];
      });
  }
}

export function finishComposition(design: Design, prompt: string, today = new Date()) {
  refreshExamples(design, prompt, today);
  if (
    wantsApp(prompt) &&
    !/\b(?:hero|cover|banner|headline|intro|masthead|header|welcome|landing|poster)\b/i.test(prompt) &&
    design.parts.some((p) => p.kind === "dashboard" || p.kind === "workspace" || p.kind === "crm") &&
    !design.parts.some((p) => p.settings.destination === "hero")
  ) {
    design.parts = design.parts.filter((p) => p.kind !== "hero");
  }
  const oneOff = singleVisit(prompt);
  if (oneOff || subscription(prompt)) {
    for (const section of design.parts) {
      if (section.kind !== "pricing") continue;
      for (const entry of section.items) {
        if (
          !oneOff &&
          !/\b(?:drop[- ]in|single (?:entry|class|visit)|day pass|one[- ]time)\b/i.test(entry.title)
        )
          continue;
        const value = entry.meta?.replace(
          /\s*(?:(?:\/|per\s*)\s*(?:yr|year|mo|month)|monthly|annually|yearly|per ticket|per person)\.?$/i,
          "",
        );
        if (value && /^(?:\p{Sc}|[a-z]{3}\s*)?[\d.,]+(?:\s*[a-z]{3})?$/iu.test(value) && value.length <= 57)
          entry.meta = value + " / visit";
      }
    }
  }
  respectRoles(design, prompt);
  if (
    !brandedPage(prompt) ||
    design.parts.length < 2 ||
    design.name === "Untitled" ||
    design.parts.some((p) =>
      ["masthead", "sidebar", "workspace", "envelope", "dashboard", "crm"].includes(p.kind),
    )
  ) {
    const hero = design.parts.find((part) => part.kind === "hero");
    if (
      hero &&
      (settingImages(prompt).length > 0 ||
        /\b(?:images?|photos?|photography|illustrat\w+|pictures?|portraits?|gallery|portfolio)\b/i.test(
          prompt,
        ))
    )
      artDirect(design, hero, prompt);
    return;
  }
  const room = () => design.parts.length < MAX_SECTIONS;
  const has = (kind: Kind) => design.parts.some((part) => part.kind === kind);
  if (!has("navbar") && room()) insert(design, "navbar");
  const hero =
    design.parts.find((p) => p.kind === "hero") ??
    (room() ? insert(design, "hero", { title: design.name, text: undefined }) : undefined);
  if (hero) {
    artDirect(design, hero, prompt);
    finishSite(design, hero, prompt);
    // New branded pages only. Don't backfill older drafts or fixed seeds.
    if (
      !hero.settings.feature &&
      !/\b(?:no|without|hide|omit|simple|minimal|plain|text[- ]only)\b.{0,20}\b(?:hero|cart|bag|preview|buttons?|links?|widgets?|controls?)\b/i.test(
        prompt,
      )
    ) {
      if (
        featureSource(design, "event") &&
        /\b(?:upcoming|next|future|this week|coming soon)\b/i.test(prompt)
      )
        hero.settings.feature = "event";
      else if (
        featureSource(design, "bag") &&
        /\b(?:shopping|cart|bag|checkout|buy|sell|storefront|store|shop)\b/i.test(prompt)
      )
        hero.settings.feature = "bag";
    }
    if (hero.text === "A little corner of the internet to call my own.") delete hero.text;
    if (hero.title === "Welcome home") hero.title = design.name;
  }
  const footer =
    design.parts.find((p) => p.kind === "footer") ??
    (room() ? insert(design, "footer", { title: design.name }) : undefined);
  if (
    footer &&
    !/\b(?:simple|minimal|plain|short|compact|small|no links?) (?:in the )?footer\b/i.test(prompt)
  ) {
    if (footer.title === "Thanks for stopping by.") footer.title = design.name;
    if (/\b(?:footer (?:navigation|links)|links in (?:the )?footer)\b/i.test(prompt))
      footer.settings.variant = "links";
    else if (!footer.settings.variant) footer.settings.variant = "simple";
  }
  for (const part of design.parts) {
    if (part.kind === "poll" && !/[?？]/.test(part.title + " " + (part.text ?? "")) && !part.text)
      part.text = "Which would you choose?";
  }
}
