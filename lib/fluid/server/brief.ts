import { requestKind, eventListings, subscription } from "./composition.ts";
import { freshColors } from "../colorways.ts";
import { type Design, type Kind, type Style } from "../design.ts";
import { families, seedFor, type Swatch } from "../palettes.ts";
import { colorNames, detectStyle, mentions, namedStyle } from "../edits.ts";
import { elements, isExtra } from "../elements.ts";
import { toolsFor, wantsApp } from "./applications.ts";
import { isAddition, additions } from "../sets/index.ts";

type Subject = [pattern: RegExp, directions: Style[], components: Kind[], suggestion?: string];
// The cues match subjects, not fixed templates. The planner can combine different
// subjects, use another composition, or set its own colors and typography.
const subjects: Subject[] = [
  [
    /\bdogs?\b|\bcats?\b|pupp|veterinar|pets?\b|rescue animal/,
    ["toy", "garden", "candy", "safari", "market"],
    ["directory", "pricing", "reservation", "reviews", "locations", "form", "team", "hours", "gallery"],
    "Use animal photographs. Use directory for adoption listings.",
  ],
  [
    /architect|numbered (?:work|project)/,
    ["swiss", "museum", "index", "ink", "blueprint"],
    ["article", "image", "timeline", "compare", "hotspots", "process"],
    "Use a numbered navbar (variant=numbered) and at least two separate article sections titled after distinct projects, with relevant images. Links follow article titles.",
  ],
  [
    /ceramic|kiln|pottery|artisan|craft|handmade/,
    ["ink", "bauhaus", "museum", "desert", "safari"],
    ["lookbook", "products", "schedule", "process", "reservation", "hours"],
    "Feature the objects and specific making techniques.",
  ],
  [
    /bakery|baker|pastry|cake|ice cream|pâtiss|patisserie|dessert|sweet shop/,
    ["patisserie", "diner", "petal", "bubble", "kitchen"],
    ["menu", "hours", "locations", "coupon", "products", "recipe"],
    "Lead with a pastry counter, a short illustrated menu or a specials board.",
  ],
  [
    /café|cafe|tea (?:room|house|shop)|matcha|coffee|roast|espresso|tea\b/,
    ["cafe", "matcha", "diner", "moss", "resort"],
    ["menu", "hours", "locations", "products", "recipe", "reservation"],
    "Use menu for the drinks, with categories and prices.",
  ],
  [
    /restaurant|bistro|diner|pizzeria|pizza|food truck|sushi|supper|cocktail|brewery|\bbar\b|steakhouse|ramen|dining|taco/,
    ["bistro", "diner", "market", "jazz", "resort"],
    ["menu", "hours", "reservation", "locations", "tip", "reviews", "recipe"],
    "Make the named dishes, useful hours and experience central.",
  ],
  [
    /recipe|cookbook|cookery|kitchen|food blog/,
    ["kitchen", "market", "margins", "bistro", "garden"],
    ["recipe", "cards", "converter", "glossary", "tabs"],
    "Use search=true cards with real ingredient quantities and a usable short method in each row. For adjustable portions use recipe too.",
  ],
  [
    /museum|exhibit|curat|art gallery|sculpture/,
    ["museum", "gallery", "ink", "luxe", "gazette"],
    ["hotspots", "lookbook", "filmstrip", "compare", "article", "ticket", "hours", "calendar"],
    "Treat exhibits as labeled works.",
  ],
  [
    /fashion|sneaker|streetwear|clothes|clothing|jewelry|lookbook|apparel|luxury|perfume|beauty/,
    ["luxe", "sneakers", "gallery", "gold", "noir"],
    ["lookbook", "products", "swatches", "customizer", "collage", "reviews", "coupon"],
    "Put the collection first. Only use relevant images or abstract still life.",
  ],
  [
    /vinyl|record (?:shop|store)|label\b|album|band\b|discography/,
    ["jazz", "basement", "disco", "xerox", "noir"],
    ["playlist", "products", "gallery", "reviews", "schedule", "ticket"],
    "Use products for a shop or gallery with filter=true for an archive. Both need distinct genres as tags and cover art images.",
  ],
  [
    /\b(?:cycling|bik(?:e|ing)|bicycl\w*|running|jogging|runner\w*|swimming|climbing|hiking|walking|rowing|surfing|sailing|marathon)\b/,
    ["alpine", "cycle", "varsity", "race", "coast", "summit"],
    ["schedule", "map", "faq", "team", "reservation", "trailprofile", "calendar", "ranking"],
    "For group outings use a schedule with concise route names, a weekday and start time in meta, difficulty in tag and distance, meeting place and terrain in text. Use a wide photo of people doing that sport.",
  ],
  [
    /jazz|night ?club\b|radio|music|dj\b|sound|podcast|mixtape|synth|beats?|studio jam|song/,
    ["jazz", "disco", "vapor", "basement", "aurora"],
    ["playlist", "schedule", "guestbook", "ticker", "poll", "gallery", "piano", "sequencer", "ticket"],
    "Use playlist for playable loops. For show or album art use a filter=true gallery and genre tags.",
  ],
  [
    /1990|90'?s\b|nineties|geocities|fan ?site|retro|web 1\.0/,
    ["orbital", "arcade", "vapor", "y2k", "xerox"],
    ["ticker", "guestbook", "poll", "gallery", "polaroids", "orbit", "memory", "reactions"],
    "Make a personal homepage of the era. For a fan site include a hero and guestbook. Use nightwave art for a radio station or personal page. Match the requested subject otherwise.",
  ],
  [
    /y2k|early 2000s/,
    ["y2k", "vapor", "bubble", "aurora"],
    ["playlist", "guestbook", "scratch", "gallery", "poll", "polaroids", "reactions"],
    "Give the page a short, playful title. For music and fan pages use a disc cover with a playlist and a guestbook.",
  ],
  [
    /festival|timetable|schedule|workshop|conference|meetup|concert|event|gathering|lineup|party/,
    ["poster", "memphis", "pop", "disco", "construct", "basement"],
    ["schedule", "ticket", "countdown", "calendar", "seating", "ticker", "map", "faq"],
    "For a multi-day festival, group a schedule by day in tag, with start times in meta.",
  ],
  [
    /travel|\btour\b|\btrip\b|journey|itinerary|vacation|hotel|resort|cruise|beach|island|sailing/,
    ["resort", "marine", "alpine", "desert", "coast"],
    ["itinerary", "postcard", "map", "weather", "polaroids", "reservation", "clocks"],
    "Make the stops specific. Maps are diagrams and weather is sample data.",
  ],
  [
    /hike|hiking|outdoor|forest|trek|adventure|mountain|climb|wildlife|trail|ski\b|camping|park\b/,
    ["alpine", "safari", "glacier", "moss", "desert"],
    ["map", "itinerary", "weather", "hotspots", "gallery", "tasks", "calendar"],
    "Pair a landscape with selectable waypoints or a field notebook.",
  ],
  [
    /coastal|seascape|photograph|photo portfolio|photography|photos\b|camera\b/,
    ["coast", "noir", "marine", "gallery", "glacier"],
    ["gallery", "filmstrip", "compare", "collage", "lookbook", "showreel", "stories"],
    "Show an image-rich gallery using distinct relevant photos. Use a different cover photo if needed.",
  ],
  [
    /wedding|invit|engage|save the date|anniversary|bridal/,
    ["petal", "gold", "moss", "library", "luxe"],
    ["envelope", "schedule", "countdown", "form", "guestbook", "postcard", "divider", "map"],
    "Start with the invitation or a beautifully typeset date. Use a local form for RSVP.",
  ],
  [
    /botanical|garden|nature|plant|floral|flower|florist|nursery/,
    ["garden", "safari", "moss", "petal", "matcha"],
    ["glossary", "hotspots", "gallery", "products", "hours", "reservation", "swatches"],
    "Use specimen names and concise annotations.",
  ],
  [
    /wellness|spa\b|meditat|breath|mindful|health|yoga|pilates|self.care|relax|calm/,
    ["spa", "lavender", "sunset", "moss", "matcha"],
    ["breathing", "timer", "habits", "team", "schedule", "reservation", "notes"],
  ],
  [
    /newspaper|news\b|press\b|magazine|literary|journal|essay|publication|blog|newsletter/,
    ["gazette", "journal", "margins", "ink", "library"],
    ["masthead", "article", "press", "quote", "form", "divider", "wordcloud", "bookshelf"],
    "Use a masthead or navbar and at least two articles with original titles and prose paragraphs, including on a transformation.",
  ],
  [
    /writer|library|book(?!ing)|reading|author|poetry|poem/,
    ["library", "margins", "journal", "noir", "ink"],
    ["bookshelf", "article", "quote", "glossary", "press", "wordcloud", "postcard"],
  ],
  [
    /cinema|movie|screening|film\b|theater|theatre/,
    ["cinema", "noir", "gold", "basement"],
    ["ticket", "seating", "calendar", "schedule", "filmstrip", "showreel", "reviews"],
  ],
  [
    /sport|tennis|fitness|league|workout|basketball|varsity|football|soccer|golf|gym|running|racing|motorsport|race\b/,
    ["race", "court", "varsity", "sneakers"],
    ["scoreboard", "ranking", "schedule", "timer", "stopwatch", "radar", "progress", "ticket", "team"],
  ],
  [
    /kid|children|toy|comic|playful|cartoon|playground|birthday|arcade|game|trivia|fun\b|quiz/,
    ["toy", "arcade", "comic", "candy", "bubble", "memphis"],
    ["quiz", "memory", "scratch", "wheel", "scoreboard", "drawing", "rating", "reactions"],
  ],
  [
    /study|student|learn|education|school|course|teach|lesson|classroom|flashcard|training/,
    ["margins", "varsity", "blueprint", "cloud", "library"],
    ["flashcards", "quiz", "survey", "glossary", "progress", "timer", "tasks", "calendar", "bookshelf"],
  ],
  [
    /\bspace\b|planet|astronom|\bstars?\b|cosmic|galaxy|lunar|science|solar system|observatory/,
    ["space", "aurora", "blueprint", "orbital"],
    ["orbit", "hotspots", "quiz", "glossary", "stats", "timeline", "countdown"],
  ],
  [
    /portfolio|designer|agency|studio|brand|typeface|typography|creative|artist|design system/,
    ["swiss", "brutal", "gallery", "wire", "pop", "bauhaus"],
    [
      "bento",
      "specimen",
      "swatches",
      "collage",
      "team",
      "resume",
      "process",
      "testimonials",
      "logos",
      "image",
    ],
  ],
  [
    /developer|coding|programmer|software|engineer|terminal|github|developer tool|documentation|code\b|hacker|cyber/,
    ["terminal", "cyber", "blueprint", "wire", "slate"],
    ["terminal", "code", "changelog", "resume", "heatmap", "bento", "tabs", "sidebar", "timeline"],
  ],
  [
    /dashboard|analytics|data\b|metrics?|sales|statistics|insight|track|listening|report|monitor|charts?|forecast/,
    ["signal", "slate", "wire", "cloud", "aurora", "night"],
    [
      "dashboard",
      "stats",
      "trend",
      "donut",
      "heatmap",
      "funnel",
      "gauge",
      "scatter",
      "radar",
      "ranking",
      "waterfall",
      "table",
      "sidebar",
      "progress",
    ],
    "For dashboards lead with dashboard and three comparable numeric meta values. No hero, date, timeframe or description in the dashboard. Label other mock data clearly.",
  ],
  [
    /organize|kanban|project management|planner|workspace|productiv|\bhabit tracker|pomodoro|task|note\b|daily|to.do/,
    ["cloud", "lavender", "slate", "wire", "matcha"],
    ["board", "timer", "calendar", "habits", "tasks", "progress", "notes", "clocks", "sidebar"],
  ],
  [
    /finance|budget|calculat|expense|cost|math\b|saving|fundrais|donation|charity|nonprofit/,
    ["slate", "wire", "garden", "studio", "moss"],
    [
      "budget",
      "tip",
      "converter",
      "calculator",
      "estimate",
      "fundraiser",
      "waterfall",
      "donut",
      "table",
      "progress",
    ],
  ],
  [
    /\bshop\b|\bstore\b|ecommerce|e-commerce|catalog|order|boutique|market|sale|cart\b|product page|storefront/,
    ["market", "sneakers", "luxe", "cloud", "patisserie"],
    ["products", "customizer", "specs", "coupon", "reviews", "lookbook", "locations", "hours"],
    "Use products for local quantities and a cart. Include a numeric price in meta.",
  ],
  [
    /startup|company|business|corporate|launch|service|saas|landing|software|\bapp\b|platform|team|recruit|jobs\b/,
    ["cloud", "slate", "aurora", "swiss", "studio", "wire"],
    [
      "features",
      "pricing",
      "logos",
      "testimonials",
      "estimate",
      "specs",
      "changelog",
      "team",
      "jobs",
      "directory",
      "stats",
      "faq",
    ],
  ],
];

const explicit: [RegExp, Style][] = [
  [/swiss|international typographic/, "swiss"],
  [/black ?letter|newsprint|newspaper/, "gazette"],
  [/pixel art|8.bit|pixel arcade/, "arcade"],
  [/\b(?:19)?90'?s\b|nineties|geocities|web 1\.0/, "orbital"],
  [/neon.*futur|cyber|sci.fi/, "cyber"],
  [/art deco|gatsby/, "gold"],
  [/constructiv/, "construct"],
  [/film noir|cinematic monochrome/, "noir"],
  [/art nouveau/, "petal"],
  [/jazz/, "jazz"],
  [/streetwear|sneaker/, "sneakers"],
  [/moto|racing/, "race"],
  [/tennis/, "court"],
  [/matcha/, "matcha"],
  [/diner/, "diner"],
  [/patisser/, "patisserie"],
  [/phosphor|command.line|crt /, "terminal"],
  [/zine|photocop|grunge/, "xerox"],
  [/y2k/, "y2k"],
  [/vaporwave|synthwave/, "vapor"],
  [/brutalis/, "brutal"],
  [/bauhaus/, "bauhaus"],
  [/memphis/, "memphis"],
  [/pop art/, "pop"],
  [/blueprint/, "blueprint"],
  [/wireframe/, "wire"],
  [/70'?s|seventies|disco/, "disco"],
  [/handwrit.*recipe|recipe.*handwrit/, "kitchen"],
];
const strongStyles =
  /\b(?:swiss|art deco|phosphor|pixel arcade|wireframe|y2k|vaporwave|synthwave|brutalist|bauhaus|memphis|pop art|blueprint|art nouveau|cyberpunk|(?:19)?90'?s|nineties|geocities|web 1\.0|photocopied|constructivist|film noir)\b/;
export function namedDirection(request: string) {
  const text = normalize(request);
  const name = namedStyle(text);
  // A subject can occur earlier than the style in the lookup table.
  // “A Bauhaus sneaker shop” should follow the requested art direction.
  const style = strongStyles.exec(text)?.[0];
  return name ?? (style ? explicit.find(([pattern]) => pattern.test(style))?.[1] : undefined);
}
const fallback: Style[] = [
  "swiss",
  "moss",
  "aurora",
  "ink",
  "cloud",
  "memphis",
  "desert",
  "brutal",
  "museum",
  "petal",
  "gallery",
  "jazz",
  "glacier",
  "bauhaus",
  "bistro",
  "slate",
];
const colorWords = new RegExp(
  "#[a-f\\d]{3,8}\\b|\\b(?:" +
    Object.keys(colorNames).join("|") +
    "|monochrome|grayscale|black and white|sepia|rainbow|duotone|pastels?)\\b",
  "i",
);
const colorFamilies: [RegExp, (keyof typeof families)[]][] = [
  [/neon|cyber|hacker|disco|after hours/, ["neon"]],
  [/dark|moody|night|noir|black|goth|jazz|cinema/, ["dark"]],
  [/minimal|quiet|calm|\blight\b/, ["quiet"]],
  [
    /bright|loud|festival|cheeky|playful|fun|poster|brutalist|streetwear|sneaker|sport|pop art|cartoon/,
    ["vivid"],
  ],
  [
    /garden|plant|forest|\btea\b|matcha|outdoor|nature|eco\b|flower|hike|mountain|botanical|trail|wellness/,
    ["green"],
  ],
  [/pastry|pâtiss|spa\b|romantic|album|cute|nursery|children|toy\b|ice cream|kids/, ["soft"]],
  [/coast|seaside|sail|ocean|beach|travel|tropical|swim|island|weekend|holiday|vacation/, ["sea"]],
  [
    /bakery|restaurant|drink|café|cafe|bar\b|coffee|espresso|artisan|chef|supper|pizza|wine|recipe|food|pottery|cook/,
    ["warm", "green"],
  ],
  [
    /arcade|radio|gamer|space|music|planet|galaxy|90'?s|retro|synth|game|web 1\.0|kid|80'?s/,
    ["neon", "vivid"],
  ],
  [/architect|photograph|editorial|magazine|exhibit|news|literary|writing/, ["quiet"]],
  [
    /developer|application|tech|finance|analytics|dashboard|metrics|company|professional|productivity|medical|budget|calendar/,
    ["quiet", "sea", "dark"],
  ],
];
// A style selector can never edit a part, honor a new named color, or
// perform a second action. Exclude those requests before sending one.
export function canChooseStyle(prompt: string, design: Design | null) {
  if (!design || prompt.length > 160 || !/\b(vibe|mood|style|theme|feel|aesthetic|look)\b/i.test(prompt))
    return false;
  const text = prompt.toLowerCase();
  if (
    colorWords.test(text) ||
    /\b(add|remove|replace|update|rename|include|exclude|put|move|resize|keep|preserve|except|without|avoid|not|don't|only|also|and|then|but|with|just|px|copy|text|new|sections?|colou?rs?|fonts?|layout|background|headline|contents?|typeface|center|left|right|padding|width|spacing|images?|photos?|charts?|buttons?|links?)\b|[#;:\n]|\d+(?:%|px|rem)\b|https?:/i.test(
      text,
    )
  )
    return false;
  // “Swiss grid” is an art direction. It doesn't mean a grid of cards.
  return mentions(text.replace(/swiss grid/g, "swiss")).length === 0;
}

// Named art directions still get a choice of ink and paper. Explicit
// colors win, as do the colors of the design during unrelated edits.
export function styleColors(request: string, style: Style, variation: string) {
  if (!variation || colorWords.test(normalize(request))) return;
  const { background, ink, accent } = freshColors(style, variation);
  return { colors: [background, ink, accent] };
}
const naturalSwatches = [
  "Clay f5eee4 341e18 944424",
  "Bone f8f5ed 17342e 41644a",
  "Woodsmoke 382720 faf1dc f7bc78",
  "Flax eee6cd 2f2719 7c343c",
  "Loam ece6db 3b271c 7f4c26",
  "Biscuit f9efdc 421d1a 983b26",
  "Parchment f8f2e9 392636 6b4253",
  "Stone d9ded6 262c2e 414958",
];
const workSwatches = [
  "Cobalt f3f5f9 1a2031 2452bd",
  "Carbon 1c1f25 f6f8fb 8dacf8",
  "Fog f7f8f9 19292b 076352",
  "Skyline 0f2031 eef5fc 79d8ef",
  "Thistle f5f3fa 231d34 6340ba",
  "Cedar 172827 f2fff2 95e0b3",
];
export function colorIdea(request: string, salt = ""): Swatch | undefined {
  const s = normalize(request);
  if (colorWords.test(s) || namedDirection(request)) return;
  const restrained =
    /\b(?:chic|elegant|refined|sophisticated|understated|earthy|natural|artisan|handmade|ceramic\w*|potter\w*|clay|fine dining|fine art|boutique)\b/i.test(
      s,
    );
  const professional =
    wantsApp(s) &&
    /\b(?:dashboards?|invoic\w*|revenue|bookkeeping|analytics|finance|tasks?|productivity|work ?spaces?|kanban|project (?:management|tracker))\b/.test(
      s,
    );
  if (
    (restrained || professional) &&
    !/\b(?:dark|bright|saturated|pastel|bold|neon|night|psychedelic|loud)\b/.test(s)
  ) {
    const options = professional ? workSwatches : naturalSwatches;
    const [label, ...values] = options[seedFor(s + salt) % options.length].split(" ");
    return { label, colors: ["#" + values[0], "#" + values[1], "#" + values[2]] };
  }
  const choice =
    colorFamilies.find(([pattern]) => pattern.test(s))?.[1] ??
    (Object.keys(families) as (keyof typeof families)[]);
  const options = choice.flatMap((k) => families[k]);
  return options[seedFor(s + salt) % options.length];
}
function rotate<T>(items: readonly T[], offset: number) {
  const index = offset % items.length;
  return [...items.slice(index), ...items.slice(0, index)];
}
// Keep a promotional code from introducing a programming theme or code
// snippet. Preserve actual code-block requests, and offsets used by mentions.
export function componentBrief(request: string) {
  return /\b(?:coupon|discount|promo|voucher)\b/i.test(request)
    ? request
        .replace(/\b(?:promo|discount) code\b/gi, (match) => "coupon".padEnd(match.length))
        .replace(/\bcode\b(?![ -]+(?:block|snippet|sample|editor|example|listing|section)\b)/gi, "deal")
    : request;
}

const normalize = (s: string) =>
  componentBrief(s)
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/guest ?book/g, "guestwall")
    .trim();
// Several subjects also have a theme named after them. They are a useful
// starting point, but only an explicit aesthetic should lock a new design.
const related: Partial<Record<Style, Style[]>> = {
  sneakers: ["sneakers", "brutal", "swiss", "race", "xerox", "gallery"],
  diner: ["diner", "bistro", "market", "disco", "pop"],
  jazz: ["jazz", "noir", "basement", "gold", "xerox"],
  matcha: ["matcha", "moss", "ink", "spa", "cafe"],
  patisserie: ["patisserie", "petal", "kitchen", "bubble", "bistro"],
  court: ["court", "varsity", "swiss", "resort", "gallery"],
  race: ["race", "slate", "construct", "terminal", "sneakers"],
};

// When a category shares a name with one of its styles, supplying all
// labels at once can make the model choose the same literal match every time.
export function assignedDirection(request: string, prior: Design | null, variation: string) {
  const named = namedDirection(request);
  if (named || prior || !variation) return named;
  const prompt = normalize(request);
  const preferred = explicit.find(([pattern]) => pattern.test(prompt))?.[1];
  return preferred && related[preferred] ? themeCandidates(request, null, variation)[0] : undefined;
}

export function themeCandidates(request: string, prior?: Design | null, variation = ""): Style[] {
  const prompt = normalize(request);
  // New drafts may start in different, subject-specific directions. An edit
  // or a retry of the same request keeps its original ordering.
  const seed = seedFor(prompt + (prior ? "" : variation));
  const matched = subjects.filter(([pattern]) => pattern.test(prompt));
  const named = namedDirection(prompt);
  const suggested = explicit.find(([pattern]) => pattern.test(prompt))?.[1];
  const rangeForSubject = !prior && variation && suggested && !named ? related[suggested] : undefined;
  const exact = named ?? (rangeForSubject ? undefined : suggested);
  const styles = new Set<Style>();
  if (exact) styles.add(exact);
  const detected = detectStyle(prompt);
  // A tool also has an art direction of its own. Mix those into the
  // subject's pool so a request for a tool can lead with its matching theme.
  const tools = toolsFor(prompt);
  const requested = requestedKinds(request)
    .filter(isAddition)
    .map((k) => additions[k].style);
  const relatedStyles = [...new Set([...requested, ...tools.styles])];
  const group =
    rangeForSubject ??
    matched[0]?.[1] ??
    (relatedStyles.length ? (["studio", "slate", "ink"] as Style[]) : fallback);
  const app = wantsApp(prompt) && tools.kinds.some(k=>k==="workspace"||k==="crm");
  if (app && !named && !prior && variation) {
    styles.add(rotate<Style>(["slate", "studio", "lantern", "inbox", "cloud", "graphite"], seed)[0]);
  }
  const range = rotate(rangeForSubject ?? [...new Set([...relatedStyles, ...group])], seed);
  if (!matched.length && !rangeForSubject && detected) styles.add(detected);
  styles.add(range[0]);
  if (relatedStyles.length) styles.add(relatedStyles[0]);
  if (detected) styles.add(detected);
  if (rangeForSubject && suggested) styles.add(suggested);
  for (const [, options] of matched.slice(1, 4)) styles.add(options[seed % options.length]);
  for (const key of [...range, ...rotate(fallback, seed)]) styles.add(key);
  return [...styles].filter((style) => style !== prior?.theme.style || style === exact).slice(0, 6);
}
function requestedKinds(request: string) {
  const editorial =
    /\b(?:newspaper|reportage|journalism|reported stories|print magazine|literary)\b/i.test(request) &&
    !/story viewer|photo stor|story slide|carousel|slideshow/i.test(request);
  return mentions(componentBrief(request)).map((m) =>
    editorial && m.kind === "stories" ? ("article" as const) : requestKind(m.kind, request),
  );
}
const core: Kind[] = ["navbar", "hero", "article", "gallery", "cards", "form", "footer"];
export function shortlist(request: string, design: Design | null): Kind[] {
  const prompt = normalize(request);
  const matches = requestedKinds(request);
  const choices = new Set<Kind>(matches);
  const add = (items: Kind[]) => items.forEach((k) => choices.add(k));
  if (eventListings(prompt)) choices.add("schedule");
  if (/\b(?:favorites?|favourites?|vot(?:e|ing)|polling|ballot)\b/.test(prompt)) choices.add("poll");
  if (subscription(prompt)) choices.add("pricing");
  if (/button|call.to.action|\bcta\b|reveal|dialog|popup|pop.up|modal/i.test(prompt)) choices.add("button");
  if (/links?|multi.?page/.test(prompt)) choices.add("links");
  if (/faq|question|help|support|accordion/.test(prompt)) choices.add("faq");
  if (/select|slider|3d|carousel/.test(prompt)) choices.add("gallery");
  design?.parts.forEach((p) => choices.add(p.kind));
  if (
    !design ||
    /add|create|insert|include|new|redesign|transform|into|convert|build|turn|append/.test(prompt)
  ) {
    const relevant = subjects.filter(([pattern]) => pattern.test(prompt));
    const tools = toolsFor(prompt);
    if (!design&&wantsApp(prompt)&&tools.kinds[0]==="crm")return [...new Set<Kind>(["crm",...matches])];
    if (
      !design &&
      wantsApp(prompt) &&
      tools.kinds.includes("workspace") &&
      !/\b(?:alongside|separate|plus|include|also|add an?|combined with)\b/i.test(prompt)
    ) {
      // A project manager is a single data set. Avoid prompting the model
      // with a wedding invitation or an agency landing page for its subject.
      return [
        ...new Set<Kind>([
          "workspace",
          ...matches,
          "priority",
          "weekly",
          "calendar",
          "tasks",
          "board",
          "notes",
          "stats",
          "dashboard",
          "timesheet",
          "table",
        ]),
      ];
    }
    add(core);
    for (const kind of tools.kinds) if (choices.size < 22) choices.add(kind);
    for (const [, , parts] of relevant) {
      for (const k of parts) if (choices.size < 28) choices.add(k);
    }
    if (!relevant.length && !tools.kinds.length) {
      add([
        "sidebar",
        "bento",
        "quote",
        "image",
        "features",
        "tabs",
        "poll",
        "schedule",
        "stats",
        "timeline",
        "faq",
        "links",
        "directory",
        "collage",
        "testimonials",
      ]);
    }
  }
  if (!design && eventListings(prompt)) choices.delete("weekly");
  return [...choices];
}
export function artDirection(request: string, existing: Design | null) {
  const prompt = normalize(request);
  const redesign =
    !existing || /redesign|turn .+ into|transform|convert|make .* (?:into|site)|reimagine/.test(prompt);
  if (!redesign) return "";
  const explicitParts = requestedKinds(request).filter(
    (k) => isExtra(k) && elements[k].label !== "color palette",
  );
  const leads = subjects
    .filter(([match]) => match.test(prompt))
    .flatMap(([, , , hint]) => (hint ? [hint] : []))
    .slice(0, 3);
  if (/(?:^|\W)(?:90'?s|1990s|nineties|eighties)/.test(prompt) && /radio|fan ?site/.test(prompt))
    leads.unshift("Use retro artwork, a hero, a genre-filtered gallery and guestbook.");
  if (/brew|coffee|baker|pastry|cake|cake shop/.test(prompt))
    leads.unshift("Feature named items and pastry or drink pictures. Avoid generic covers.");
  if (/botanical garden|glasshouse|conservatory|arboretum/.test(prompt))
    leads.unshift("Use greenhouse or gardenpath for the hero and avoid flower shop imagery.");
  if (/floral|florist|flower shop/.test(prompt))
    leads.unshift("Match captions to the actual flowers in the library, e.g. daisy, blossom, rose and lily.");
  const { hint, kinds: tools } = toolsFor(prompt);
  if (wantsApp(prompt)) {
    leads.length = 0;
    if (tools.includes("workspace")&&!tools.includes("crm"))
      leads.push(
        "Build the actual task app as one workspace with the requested views, owner, stage and weekday for each record. The UI already handles search, add, reassignment, reschedule, completion, hiding done, undo, views and task totals. Provide useful realistic records, not descriptions of features. Do not duplicate the same records in other sections.",
      );
  }
  if (hint) leads.unshift(hint);
  if (tools.length && wantsApp(prompt)) {
    leads.unshift(
      "Lead with the working interface. Consider " +
        tools.slice(0, 4).join(", ") +
        ". Skip marketing sections unless requested. View changes belong on the same tool.",
    );
  }
  if (explicitParts.length)
    leads.unshift(
      "Prefer requested controls where relevant: " + [...new Set(explicitParts)].join(", ") + ".",
    );
  return leads.join("\n");
}

// Change the shape of the opening as well as its palette. A request for a
// specific section, sequence or alignment always takes precedence.
export function openingIdea(request: string, variation: string) {
  if (!variation || namedDirection(request) || wantsApp(request)) return "";
  const text = normalize(request);
  if (
    !/\b(?:website|site|store|storefront|shop|portfolio|homepage|home page|landing page|cafe|café|bakery|restaurant|festival|club|brand)\b/.test(
      text,
    ) ||
    /\b(?:without|no|omit|only|first|top|above|below|before|after|cover|hero|masthead|banner|center|left|right|align|layout|single|just)\b|don't|do not/.test(
      text,
    )
  )
    return "";
  const ideas = [
    "Use a compact split hero to bring the main interactive section into view early.",
    "Open with an image-led hero, with its short title beside the image. Then go straight to the main interaction.",
    "Give the hero an oversized title and a wide photo below it (variant=stack).",
    "Place an inviting photo beside the opening title (variant=reverse). Emphasize the first activity.",
    "Start with a cinematic full-width photo hero (variant=cover) and a concise title over it.",
  ];
  const idea = ideas[seedFor("structure/" + text + variation) % ideas.length];
  const swatch =
    colorWords.test(text) &&
    !/\b(?:background|ink|text|foreground|accent|on|dark|light|white|black|monochrome|pastel|contrast)\b/.test(
      text,
    );
  if (!swatch) return idea;
  const role = [
    "a large area of the background",
    "the accent on a near-black page",
    "bold type on a light page",
    "the accent on a warm paper background",
  ];
  return idea + " Feature the requested color in " + role[seedFor("hue/" + variation) % role.length] + ".";
}
