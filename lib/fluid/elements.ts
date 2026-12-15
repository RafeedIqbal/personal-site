// A small shared index keeps direct edits, autocomplete and model retrieval in sync.
// Put sample copy in the server catalog rather than shipping it with the editor.
import { parsePrice } from "./price.ts";
// The original catalog stored this hint as section copy. Recognize it in
// earlier designs so the renderer can put the notice beside the action.
export const transactionNotice = "A local demo. No payment or booking is made.";
import { additions } from "./sets/index.ts";
type Group = "visual" | "shop" | "people" | "charts" | "tools" | "play" | "print";
function element(group: Group, label: string, aliases: string, guide: string, rows = true) {
  return { group, label, aliases: aliases ? aliases.split("|") : [], guide, rows };
}
export const elements = {
  collage: element(
    "visual",
    "photo collage",
    "scrapbook|photo scrapbook",
    "Overlapping cutouts. Give 3–5 pictured rows with short captions.",
  ),
  filmstrip: element(
    "visual",
    "filmstrip",
    "film strip|contact sheet",
    "Horizontal strip of photos with frame numbers and an enlarged selection.",
  ),
  compare: element(
    "visual",
    "before and after slider",
    "comparison slider|image comparison|before after|before and after|image slider",
    "Drag to compare two images. Exactly two pictured rows.",
  ),
  hotspots: element(
    "visual",
    "hotspot image",
    "hotspot|image hotspots|interactive image|annotated image",
    "Part image with selectable details. Rows are pins with title and text.",
  ),
  lookbook: element(
    "visual",
    "lookbook",
    "fashion lookbook|look book",
    "Fashion spread with an indexed picture selector. Supply pictured looks.",
  ),
  bento: element(
    "visual",
    "bento grid",
    "bento box|mosaic|feature grid",
    "Uneven tiles combining images, facts and descriptions. Supply 4–6.",
  ),
  stories: element(
    "visual",
    "story viewer",
    "story reel|photo stories|story cards|stories carousel",
    "Paged visual stories with progress and next controls. Pictured rows.",
  ),
  swatches: element(
    "visual",
    "color palette",
    "palette|colour palette|color swatches|colour swatches|swatch grid",
    "Selectable colors. Hex in meta, color name in title.",
  ),
  specimen: element(
    "visual",
    "type specimen",
    "typography tester|font tester|type tester|font preview",
    "Interactive type size, font and sample text. Set title and text only.",
    false,
  ),
  drawing: element(
    "visual",
    "drawing pad",
    "sketchpad|sketch pad|drawing board|whiteboard|doodle pad",
    "Freehand vector sketch pad with colors, undo and clear.",
    false,
  ),
  polaroids: element(
    "visual",
    "polaroid wall",
    "photo wall|instant photos|polaroid gallery",
    "Stack of captioned instant photos. Pick a print to bring it forward.",
  ),
  showreel: element(
    "visual",
    "slideshow",
    "slide show|image reel|photo reel|picture show",
    "Timed slideshow of pictured rows. Local still images only, with manual controls.",
  ),

  products: element(
    "shop",
    "product grid",
    "products grid|shop grid|storefront|shopping cart|product catalog|shopping bag",
    "Product grid includes a cart and tag filters. Use filter=true for categories, distinct tags, requested prices with currency in meta and pictures.",
  ),
  menu: element(
    "shop",
    "restaurant menu",
    "food menu|drinks menu|dinner menu|cafe menu|coffee menu|cocktail menu|price list",
    "Dishes, drinks or services with grouped categories in tag, prices in meta.",
  ),
  customizer: element(
    "shop",
    "product configurator",
    "customiser|configurator|product customizer|product builder",
    "Mix and sum selected options. Each option has a price with currency in meta and optional picture.",
  ),
  reservation: element(
    "shop",
    "reservation calendar",
    "booking calendar|appointment scheduler|time slots|table reservation|booking widget",
    "Pick a day and a time slot for a local reservation. Titles are times.",
  ),
  ticket: element(
    "shop",
    "event ticket",
    "ticket stub|boarding pass|admission ticket|concert ticket",
    "Perforated ticket with event info. Rows are fields with label in title and value in meta.",
  ),
  seating: element(
    "shop",
    "seat picker",
    "seating chart|seat map|seat selector|cinema seats",
    "Interactive theater seat selection with a local preview.",
    false,
  ),
  specs: element(
    "shop",
    "comparison table",
    "feature comparison|product comparison|spec sheet|specifications",
    "Compare two options per row. Feature in title, left value in tag, right in meta.",
  ),
  estimate: element(
    "shop",
    "cost estimator",
    "quote calculator|price calculator|cost calculator|estimator",
    "Calculate a local quote from quantity controls. Unit price with currency in meta.",
  ),
  coupon: element(
    "shop",
    "coupon",
    "discount code|promo code|voucher",
    "Offer in title, bare coupon code alone in text. No other fields for code or amount.",
    false,
  ),
  fundraiser: element(
    "shop",
    "fundraising tracker",
    "fundraising progress|fundraising goal|fundraiser thermometer|donation goal|donation meter|crowdfunding",
    "Local pledge and goal. First row meta is amount raised, second is goal, plain numbers.",
  ),
  hours: element(
    "shop",
    "opening hours",
    "business hours|store hours|office hours",
    "Opening hours list. Day or group in title, time range in meta.",
  ),
  locations: element(
    "shop",
    "location finder",
    "store locator|branches|branch finder|store finder",
    "Search locations. Neighborhood in title, address in text, hours in meta.",
  ),

  testimonials: element(
    "people",
    "testimonials",
    "testimonial|testimonial slider|testimonials carousel|customer quotes",
    "Rotating quotes. Person in title, quote in text, role in meta.",
  ),
  team: element(
    "people",
    "team directory",
    "team members|staff|team grid|team bios|employee directory",
    "People with expandable bios. Name, bio, role in meta.",
  ),
  logos: element(
    "people",
    "logo wall",
    "logo strip|logos grid|sponsors|clients|logo cloud|partner logos",
    "Typographic brand marks. Original brand names as titles.",
  ),
  features: element(
    "people",
    "feature list",
    "feature cards|benefits|services|feature showcase",
    "Expandable features with a large visual preview. Title, detail, optional image.",
  ),
  process: element(
    "people",
    "process steps",
    "steps|how it works|stepper|process timeline|step by step",
    "Step-by-step guide with previous and next controls. One step per row.",
  ),
  press: element(
    "people",
    "press clippings",
    "news feed|press coverage|newsroom|press list",
    "News headlines open the full note. Outlet in tag and date in meta.",
  ),
  changelog: element(
    "people",
    "changelog",
    "change log|release notes|version history",
    "Release history with versions in meta and change type in tag.",
  ),
  glossary: element(
    "people",
    "glossary",
    "dictionary|definitions|alphabetical index",
    "A–Z jump filter for terms and definitions.",
  ),
  directory: element(
    "people",
    "resource directory",
    "search directory|listing directory|resource library|listings",
    "Search and save resources locally. Category in tag, description in text.",
  ),
  reviews: element(
    "people",
    "customer reviews",
    "star reviews|review list|ratings and reviews",
    "Filter reviews by stars. Reviewer in title, rating from 1–5 in meta, comment in text.",
  ),
  jobs: element(
    "people",
    "job board",
    "jobs board|job listings|careers|vacancies|open positions",
    "Job postings with descriptions and saved roles. Location in tag and type in meta.",
  ),
  resume: element(
    "people",
    "resume",
    "cv|résumé|work experience|employment history|experience section",
    "Printable-style employment history. Role, description, organization in tag, dates in meta.",
  ),

  trend: element(
    "charts",
    "line chart",
    "line graph|area chart|time series|trend chart",
    "Selectable time series points. Category in title, number in meta.",
  ),
  donut: element(
    "charts",
    "donut chart",
    "doughnut chart|pie chart|ring chart",
    "Interactive part-to-whole chart. Numeric weights in meta.",
  ),
  heatmap: element(
    "charts",
    "heatmap",
    "heat map|activity calendar|contribution graph",
    "Calendar intensity grid. One row per day with one number in meta.",
  ),
  ranking: element(
    "charts",
    "leaderboard",
    "ranking table|rankings|top list|bar chart|horizontal chart",
    "Sortable ranked values with bars. Numeric meta.",
  ),
  progress: element(
    "charts",
    "progress bars",
    "progress tracker|progress bar|skill bars|skills|progress rings",
    "Goal meters with numeric meta from 0–100.",
  ),
  gauge: element(
    "charts",
    "gauge",
    "speedometer|dial gauge|meter",
    "Interactive dial. Metric titles and numeric meta from 0–100.",
  ),
  radar: element(
    "charts",
    "radar chart",
    "spider chart|radar graph",
    "Polygon chart. 3–8 metrics with numeric meta from 0–100.",
  ),
  scatter: element(
    "charts",
    "scatter plot",
    "scatterplot|bubble chart|scatter chart",
    "Selectable points. Numeric x in tag, numeric y in meta.",
  ),
  waterfall: element(
    "charts",
    "waterfall chart",
    "bridge chart|balance chart",
    "Cumulative waterfall with positive and negative changes in numeric meta.",
  ),
  funnel: element(
    "charts",
    "funnel chart",
    "sales funnel|conversion funnel",
    "Stepped conversion funnel, numbers in meta from largest to smallest.",
  ),
  calendar: element(
    "charts",
    "calendar",
    "monthly calendar|date picker|month view",
    "Interactive month grid. Dates in meta as YYYY-MM-DD, event in title.",
  ),
  scoreboard: element(
    "charts",
    "scoreboard",
    "score board|score keeper|scorekeeper",
    "Two interactive score counters. Team names and numeric meta.",
  ),

  stopwatch: element(
    "tools",
    "stopwatch",
    "stop watch|lap timer",
    "Timer with laps, pause and reset.",
    false,
  ),
  timer: element(
    "tools",
    "focus timer",
    "pomodoro|pomodoro timer|kitchen timer|interval timer",
    "Adjustable focus countdown with start, pause and reset.",
    false,
  ),
  clocks: element(
    "tools",
    "world clock",
    "world clocks|time zones|timezone clock|international time",
    "Live local clocks. City in title, IANA timezone in meta.",
  ),
  converter: element(
    "tools",
    "unit converter",
    "unit conversion|measurement converter|temperature converter",
    "Live converter for distance, mass and temperature.",
    false,
  ),
  tip: element(
    "tools",
    "tip calculator",
    "bill splitter|split bill|gratuity calculator",
    "Calculate a tip and split the bill locally.",
    false,
  ),
  notes: element(
    "tools",
    "notepad",
    "note pad|sticky notes|scratchpad|notes app",
    "Editable note board with add and remove. Rows are starting notes.",
  ),
  habits: element(
    "tools",
    "habit tracker",
    "daily tracker|routine tracker|habit grid",
    "Weekly habit checklist with per-day toggles. One row per habit.",
  ),
  board: element(
    "tools",
    "kanban board",
    "kanban|task board|project board|board view",
    "Local task board with movable cards. Stage in tag, task in title.",
  ),
  budget: element(
    "tools",
    "budget planner",
    "expense tracker|spending tracker|budget tracker",
    "Editable budget with totals. Expense line items with numeric meta.",
  ),
  code: element(
    "tools",
    "code block",
    "code snippet|code sample|syntax highlighter",
    "Inert code sample with line numbers and copy. Put safe plain text in text.",
    false,
  ),
  piano: element(
    "tools",
    "piano",
    "synth keyboard|keyboard instrument|musical keyboard|synthesizer",
    "Playable musical keys with local sound.",
    false,
  ),
  sequencer: element(
    "tools",
    "drum machine",
    "beat maker|beat sequencer|step sequencer|drum pad",
    "Programmable rhythm grid with tempo and playback.",
    false,
  ),

  quiz: element(
    "play",
    "quiz",
    "trivia|trivia quiz|knowledge quiz",
    "Single-choice quiz. Each question in title, correct answer in text, two distractors in tag and meta.",
  ),
  flashcards: element(
    "play",
    "flashcards",
    "flash cards|flash card|study cards",
    "Flip to reveal answers. Front in title and back in text.",
  ),
  survey: element(
    "play",
    "survey",
    "questionnaire|feedback survey|survey form",
    "Multi-step local survey with a review screen. One question in each title.",
  ),
  memory: element(
    "play",
    "memory game",
    "matching game|card matching|memory cards",
    "Turn over tiles to match shapes. No rows needed.",
    false,
  ),
  wheel: element(
    "play",
    "prize wheel",
    "spinning wheel|spin wheel|wheel of fortune|random picker|decision wheel",
    "Pick a random item with a spinning wheel. 2–8 short choices in titles.",
  ),
  breathing: element(
    "play",
    "breathing exercise",
    "breathing guide|breathing timer|meditation timer|breathing circle",
    "Paced breathing animation with start and stop.",
    false,
  ),
  rating: element(
    "play",
    "star rating",
    "rating widget|five star rating|feedback rating|rating stars",
    "Interactive five-star feedback.",
    false,
  ),
  reactions: element(
    "play",
    "reaction buttons",
    "reaction bar|like button|emoji reactions|reactions bar",
    "Reaction toggles with local counts.",
    false,
  ),
  recipe: element(
    "play",
    "recipe card",
    "ingredient calculator|ingredients|serving calculator",
    "Scale portions. Ingredient in title, numeric amount in meta and unit in tag.",
  ),
  itinerary: element(
    "play",
    "itinerary",
    "travel itinerary|trip planner|travel route|day planner",
    "Day planner with step selection. Time in meta, note in text, day in tag.",
  ),
  map: element(
    "play",
    "route map",
    "interactive map|trail map|map of stops|waypoints",
    "Schematic map of stops. Selectable pins show details. No real geolocation.",
  ),
  weather: element(
    "play",
    "weather forecast",
    "forecast|weather widget|weather card",
    "Sample forecast. Day in title, conditions in text, degrees Celsius in numeric meta.",
  ),

  masthead: element(
    "print",
    "masthead",
    "newspaper masthead|magazine masthead",
    "Full-width typographic nameplate with issue notes in text.",
    false,
  ),
  divider: element(
    "print",
    "decorative divider",
    "section divider|separator|horizontal rule|ornamental divider",
    "Decorative rule with short optional title in the middle.",
    false,
  ),
  wordcloud: element(
    "print",
    "word cloud",
    "tag cloud|keyword cloud|wordcloud",
    "Weighted selectable terms with definitions. Weight in numeric meta.",
  ),
  orbit: element(
    "print",
    "orbit diagram",
    "solar system|orbital diagram|planetarium",
    "Interactive orbital illustration. Each row is a planet and its description.",
  ),
  terminal: element(
    "print",
    "terminal",
    "command line|console|terminal window|command prompt",
    "Simulated command prompt. Allowlisted command names in titles and static replies in text.",
  ),
  envelope: element(
    "print",
    "invitation",
    "wedding invitation|envelope|invitation card|invite",
    "Open a folded invitation to read the message in text.",
    false,
  ),
  bookshelf: element(
    "print",
    "bookshelf",
    "book shelf|reading list|bookcase|book collection",
    "Colorful book spines open a reading card. Author in meta and blurb in text.",
  ),
  postcard: element(
    "print",
    "postcard",
    "flip card|post card",
    "Flip from a picture to a message. Use image and text.",
    false,
  ),
  scratch: element(
    "print",
    "scratch card",
    "scratch off|scratchcard|reveal card",
    "A scratch-to-reveal tile with a keyboard option. Prize message in text.",
    false,
  ),
  ...additions,
} as const;
export type ExtraKind = keyof typeof elements;
export const extraKinds = Object.keys(elements) as ExtraKind[];
export function isExtra(value: string): value is ExtraKind {
  return Object.hasOwn(elements, value);
}
export const extraGuides = Object.fromEntries(extraKinds.map((k) => [k, elements[k].guide])) as Record<
  ExtraKind,
  string
>;

// Typed fields are part of the design contract. The planner can normalize
// common formatting. Stored designs and shared snapshots must already comply.
export type FieldType = "price" | "number" | "positive" | "percent" | "rating" | "hex" | "zone";
export const metadata: Partial<Record<ExtraKind, FieldType>> = {
  swatches: "hex",
  clocks: "zone",
  budget: "positive",
  customizer: "price",
  products: "price",
  estimate: "price",
  fundraiser: "positive",
  recipe: "positive",
  reviews: "rating",
  wordcloud: "positive",
  weather: "number",
  trend: "number",
  donut: "positive",
  heatmap: "positive",
  ranking: "number",
  progress: "percent",
  gauge: "percent",
  radar: "percent",
  scatter: "number",
  waterfall: "number",
  funnel: "positive",
  scoreboard: "positive",
};
export function validField(type: FieldType, value?: string) {
  if (type === "price") return !value || !!parsePrice(value);
  if (!value) return false;
  if (type === "hex") return /^#[\da-f]{6}$/i.test(value);
  if (type === "zone") {
    if (!/^[A-Za-z]+(?:[_/+-][a-z0-9]+)*$/i.test(value)) return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return false;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) return false;
  if (type === "rating") return n >= 1 && n <= 5;
  if (type === "percent") return n >= 0 && n <= 100;
  return type === "number" || n >= 0;
}
