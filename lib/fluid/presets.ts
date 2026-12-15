import { sample as collectionSample } from "./sets/samples.ts";
import { isAddition, type Addition } from "./sets/index.ts";
import { transactionNotice as local, type ExtraKind } from "./elements.ts";
import type { Part, Item } from "./design.ts";
import type { ImageId } from "./images.ts";

const photo = (title: string, image: ImageId, text?: string, meta?: string): Item => ({
  title,
  image,
  text,
  meta,
});
const row = (title: string, text?: string, meta?: string, tag?: string): Item => ({
  title,
  text,
  meta,
  tag,
});
const values = (fields: Record<string, string | number>) =>
  Object.entries(fields).map(([title, value]) => row(title, undefined, String(value)));
const options = (...names: string[]) => names.map((title) => ({ title }));
const scenes = [
  photo("The blue hour", "fjord", "The last boat crosses the inlet."),
  photo("The coast path", "cliff", "Only gulls along the path today."),
  photo("Incoming tide", "spray", "White water climbs the rocks."),
  photo("Another summer", "shore", "The evening sun cuts through the trees."),
];
const studio = [
  photo("The courtyard", "courtyard", "The garden is the center of the house."),
  photo("An open corner", "glass", "Two walls disappear into the view."),
  photo("Sun and shade", "facade", "A second skin keeps the afternoon sun out."),
];
const notes = [
  row("Collect", "Start with two or three things you want to keep."),
  row("Arrange", "Put them in order, then try a surprising pairing."),
  row("Share", "Make a snapshot and send the link to a friend."),
];
const releases = [
  row("Listening rooms", "Invite a few friends to start a shared queue.", "May 18", "New"),
  row("Better search", "Search by label or catalog number.", "April 6", "Update"),
  row("Mini player", "Keep a record playing while you browse.", "March 23", "New"),
];
const routes = [
  row("Market square", "Pick up a sesame roll from the bakery.", "09:00", "Day one"),
  row("Botanical garden", "Enter through the north gate.", "10:30", "Day one"),
  row("Canal walk", "Follow the water toward the train station.", "14:00", "Day one"),
  row("Hilltop shrine", "Watch the first light from the ridge.", "06:45", "Day two"),
];
const sample = [
  row("Field recordings", "Wind and bell tones in the hills.", "14", "Sound"),
  row("Clay studies", "A small archive of wheel-thrown shapes.", "10", "Design"),
  row("A walk in June", "Sketches of a changing neighborhood.", "18", "Design"),
];
const data = { January: 42, February: 32, March: 65, April: 57, May: 78, June: 98, July: 82 };
const make = (title: string, items: Item[] = [], text?: string, image?: ImageId) => ({
  title,
  items,
  text,
  image,
});

// These defaults make short, standalone commands immediately usable. A generated
// section can replace any copy or rows without adding executable behavior.
const presets: Record<Exclude<ExtraKind, Addition>, Partial<Part>> = {
  collage: make("Postcards from the edge", scenes),
  filmstrip: make("Contact sheet", scenes),
  compare: make("Two views", [photo("Morning", "cove"), photo("Evening", "shore")]),
  hotspots: make(
    "Inside the studio",
    [
      row("Workspace", "North light falls across the desk all day."),
      row("Surface", "The top is laminated oak."),
      row("Details", "A corner for things we use every morning."),
    ],
    undefined,
    "desk",
  ),
  lookbook: make("Open spaces", studio),
  bento: make("A week away", [...scenes, row("Distance walked", "Along the coast and back again.", "42 km")]),
  stories: make("From the road", scenes),
  swatches: make(
    "After the rain",
    values({ Pine: "#154C43", Fog: "#DDE7DB", Peony: "#EA7691", Ochre: "#DE9A2F", Ink: "#132530" }),
  ),
  specimen: make("Type specimen", [], "The quick brown fox jumps over the lazy dog."),
  drawing: make("Sketchbook"),
  polaroids: make("Summer on film", scenes),
  showreel: make("The coastline", scenes),
  products: make(
    "Small editions",
    [
      photo("Wave study", "waves", "Open edition print", "24"),
      photo("Red bloom", "bloom", "Screen print", "36"),
      photo("Daybreak", "rays", "Risograph poster", "18"),
    ],
    local,
  ),
  menu: make("Menu", [
    row("Tomato toast", "Whipped ricotta and fresh basil", "$9", "Kitchen"),
    row("Lemon pasta", "Brown butter, lemon and sage", "$14", "Kitchen"),
    row("Short black", "Double espresso", "$4", "Drinks"),
    row("Cold brew", "Sweet cream and ice", "$6", "Drinks"),
  ]),
  customizer: make("Build a gift box", [
    photo("Coffee", "coffee", "Freshly roasted", "14"),
    photo("Cup", "cup", "Glazed stoneware", "28"),
    photo("Flowers", "bouquet", "Seasonal stems", "18"),
  ]),
  reservation: make("Reserve a table", options("12:00", "12:30", "13:15", "17:15", "18:30", "19:45"), local),
  ticket: make(
    "Sunday matinee",
    values({ Date: "24 May", Doors: "14:30", Venue: "Garden Hall", Seat: "B–19" }),
  ),
  seating: make("Choose your seats", [], local),
  specs: make("Compare editions", [
    row("Paper", undefined, "Cotton", "Recycled"),
    row("Pages", undefined, "128", "64"),
    row("Binding", undefined, "Sewn", "Stapled"),
  ]),
  estimate: make(
    "Estimate your order",
    values({ "Small print": 12, "Framed print": 42, "Gift wrapping": 4 }),
  ),
  coupon: make("Save 15% on your first order", [], "FIRST15"),
  fundraiser: make("Build the community garden", values({ Raised: 3600, Goal: 5000 }), local),
  hours: make(
    "Opening hours",
    values({
      Monday: "Closed",
      "Tuesday to Thursday": "10:00 – 18:00",
      Friday: "10:00 – 21:00",
      Weekends: "09:00 – 17:00",
    }),
  ),
  locations: make("Find a studio", [
    row("Riverside", "18 Quay Lane", "09:00 – 17:00"),
    row("Old town", "4 Market Square", "11:00 – 19:00"),
    row("North hill", "26 Park Road", "10:00 – 18:00"),
  ]),
  testimonials: make("Notes from readers", [
    row(
      "Ari Malik",
      "I keep the spring issue on my desk and open it to a different page each morning.",
      "Illustrator",
    ),
    row("Sam Lowe", "I came for the photographs and stayed for the letters from other readers.", "Editor"),
    row("Noor Awan", "The maps were so good that we took them on the train with us.", "Photographer"),
  ]),
  team: make("People", [
    row("Lee Park", "Directs our print studio and darkroom.", "Photographer"),
    row("Maya Khan", "Draws our maps and spot illustrations.", "Illustrator"),
    row("Bo Lane", "Looks after the writing and interviews.", "Editor"),
  ]),
  logos: make("Our partners", options("Kite", "Folio", "Grain", "Daytrip", "Westward")),
  features: make("A closer look", studio),
  process: make("How it works", notes),
  press: make("In the press", [
    row(
      "A new voice in print",
      "A small edition makes room for first-time writers.",
      "June 6",
      "The Sunday Review",
    ),
    row("Inside the bindery", "The team behind this year’s handmade paper covers.", "May 2", "Paper Journal"),
  ]),
  changelog: make("Release notes", releases),
  glossary: make("Print glossary", [
    row("Bleed", "The extra printed area beyond the trimmed page."),
    row("Folio", "The printed page number."),
    row("Gutter", "The space between columns or near the spine."),
    row("Kerning", "Spacing between individual letter pairs."),
  ]),
  directory: make("Resource library", sample),
  reviews: make("Reader reviews", [
    row("Lia T.", "The binding lies perfectly flat on my desk.", "5"),
    row("River R.", "Loved the pull-out map. I wish it came in pocket size.", "4"),
    row("Kai M.", "The photographs look brilliant on this paper.", "5"),
  ]),
  jobs: make("Open roles", [
    row("Product designer", "Work with the print team on our reading app.", "Full time", "Remote"),
    row("Copy editor", "Edit essays and review the monthly issue.", "Part time", "London"),
    row("Studio assistant", "Look after the workshop and screen printing equipment.", "Full time", "Dhaka"),
  ]),
  resume: make("Experience", [
    row("Design lead", "Led the small team behind a new city guide.", "2023 – Present", "Weekday Studio"),
    row("Book designer", "Designed a collection of pocket field guides.", "2020 – 2023", "Field Press"),
  ]),
  trend: make("Monthly listeners", values(data)),
  donut: make("Where listeners tune in", values({ Mobile: 52, Desktop: 30, Speakers: 18 })),
  heatmap: make("Daily listening", values(data)),
  ranking: make(
    "Most played",
    values({ "Late Night": 220, "Soft Static": 185, "Morning Room": 156, "In Transit": 98 }),
  ),
  progress: make("In progress", values({ Recording: 92, Mixing: 65, Mastering: 34 })),
  gauge: make("Studio levels", values({ Input: 72, Output: 54, Monitor: 35 })),
  radar: make("Sound profile", values({ Warmth: 79, Bass: 56, Clarity: 90, Depth: 60, Energy: 82 })),
  scatter: make("Time and volume", [
    row("Morning", undefined, "65", "8"),
    row("Lunch", undefined, "35", "12"),
    row("Afternoon", undefined, "50", "15"),
    row("Evening", undefined, "85", "18"),
    row("Night", undefined, "54", "22"),
  ]),
  waterfall: make(
    "Weekly change",
    values({ Monday: 125, Tuesday: 40, Wednesday: -25, Thursday: 60, Friday: -12 }),
  ),
  funnel: make(
    "From visitor to listener",
    values({ Visitors: 12800, Previews: 8600, Listens: 5300, Follows: 2100 }),
  ),
  calendar: make("Calendar", []),
  scoreboard: make("Match score", values({ Waves: 0, Tides: 0 })),
  stopwatch: make("Stopwatch"),
  timer: make("Focus time"),
  clocks: make(
    "World clocks",
    values({
      Dhaka: "Asia/Dhaka",
      London: "Europe/London",
      "New York": "America/New_York",
      Tokyo: "Asia/Tokyo",
    }),
  ),
  converter: make("Convert units"),
  tip: make("Split the bill"),
  notes: make("Quick notes", [
    row("To remember", "Leave the prints by the door."),
    row("Next weekend", "Take the slow train north."),
  ]),
  habits: make("My week", options("Take a walk", "Read", "Sketch")),
  board: make("Project board", [
    row("Choose the cover", undefined, undefined, "To do"),
    row("Edit photographs", undefined, undefined, "Doing"),
    row("Plan the issue", undefined, undefined, "Done"),
  ]),
  budget: make("Monthly expenses", values({ Rent: 850, Groceries: 260, Transit: 85, Internet: 35 })),
  code: make("Example", [], "function greet(name) {\n  return `Hello, ${name}!`;\n}"),
  piano: make("Little piano"),
  sequencer: make("Beat lab"),
  quiz: make("Quick quiz", [
    row("Which planet has the shortest year?", "Mercury", "Mars", "Venus"),
    row("Which is the largest ocean?", "Pacific", "Atlantic", "Indian"),
    row("What is 7 × 8?", "56", "54", "64"),
  ]),
  flashcards: make("Study cards", [
    row("A triangle’s interior angles", "180°"),
    row("A full turn", "360°"),
    row("A right angle", "90°"),
  ]),
  survey: make(
    "Quick survey",
    options("How did you find us?", "What did you enjoy most?", "What should we add next?"),
  ),
  memory: make("Find the pairs"),
  wheel: make("Pick an activity", options("Walk", "Write", "Read", "Cook", "Draw", "Dance")),
  breathing: make("Take a moment"),
  rating: make("How was it?"),
  reactions: make("Leave a reaction"),
  recipe: make(
    "Lemon dressing",
    [
      row("Olive oil", undefined, "4", "tbsp"),
      row("Lemon juice", undefined, "2", "tbsp"),
      row("Dijon mustard", undefined, "1", "tsp"),
    ],
    "Whisk until the dressing comes together.",
  ),
  itinerary: make("A weekend walk", routes),
  map: make("Walking route", routes),
  weather: make("Sample forecast", [
    row("Today", "Sunny", "24"),
    row("Tomorrow", "Rain", "21"),
    row("Wednesday", "Cloudy", "22"),
    row("Thursday", "Sun", "26"),
  ]),
  masthead: make("The Daily", [], "Saturday edition"),
  divider: make("✳"),
  wordcloud: make("Explore by subject", [
    row("Print", "Small-run books and independent publications.", "17"),
    row("Design", "Type and layout studies.", "32"),
    row("Radio", "Broadcasts after dark.", "16"),
    row("Travel", "Notes from the road.", "27"),
  ]),
  orbit: make("Inner planets", [
    row("Mercury", "A year here is just 88 Earth days."),
    row("Venus", "Bright enough to see at twilight."),
    row("Earth", "Our blue planet."),
    row("Mars", "Look for its rusty glow."),
  ]),
  terminal: make("Studio terminal", [
    row("about", "An independent creative studio."),
    row("work", "Print, digital and motion."),
    row("hours", "Monday to Friday, 10 to 6."),
  ]),
  envelope: make("You’re invited", [], "Come to the garden on Saturday at four. Bring your favorite book."),
  bookshelf: make("Reading shelf", [
    row("The Blue Hour", "An evening walk through a changing city.", "N. Noor"),
    row("Small Hours", "Twelve essays on night work.", "R. Lee"),
    row("Into the Pines", "Notes from the forest floor.", "M. Bay"),
    row("Salt Air", "One year on an island.", "S. West"),
  ]),
  postcard: make(
    "Hello from the coast",
    [],
    "We took the ferry at dawn. I wish you could see the color of the water.",
    "cove",
  ),
  scratch: make("A little surprise", [], "You found the hidden star!"),
};

export function preset(kind: ExtraKind): Partial<Part> {
  if (isAddition(kind)) return collectionSample(kind);
  const copy = structuredClone(presets[kind]);
  if (kind === "calendar") {
    const month = new Date().toISOString().slice(0, 7);
    copy.items = [row("Open studio", undefined, month + "-08"), row("Print swap", undefined, month + "-21")];
  }
  return copy;
}
