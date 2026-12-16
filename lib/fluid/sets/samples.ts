import type { Item, Part } from "../design.ts";
import type { ImageId } from "../images.ts";
import { additions, type Addition } from "./index.ts";

type Rows = Item[];
const row = (title: string, text?: string, meta?: string, tag?: string, image?: ImageId): Item => ({
  title,
  text,
  meta,
  tag,
  image,
});
const names = (...labels: string[]) => labels.map((label) => row(label));
const values = (items: Record<string, string | number>) =>
  Object.entries(items).map(([name, value]) => row(name, undefined, String(value)));
const set = (title: string, items: Rows = [], image?: ImageId, text?: string) => ({
  title,
  items,
  image,
  text,
});
const art = (title: string, image: ImageId, text?: string, meta?: string, tag?: string) =>
  row(title, text, meta, tag, image);

const pictures = [
  art("Low tide", "cove", "Tide pools hold the morning sky."),
  art("Rock face", "cliff", "We trace a white chalk seam below the headland."),
  art("Breaking water", "spray", "The wind turns as we reach the point."),
  art("Last light", "shore", "We reach the ferry at dusk."),
  art("Open water", "swell", "The boat rolls gently in the dark."),
  art("A new shore", "fjord", "At first light, mountains rise out of the mist."),
];
const prints = [
  art("Blue tide", "waves", "Screen print on recycled paper", "$24", "Blue"),
  art("Aster", "bloom", "Two inks on rag paper", "$36", "Red"),
  art("Halo", "rays", "Risograph on cotton", "$18", "Amber"),
];
const studio = [
  art("Trace", "facade", "Patterns made by an afternoon of sunlight.", "02:10", "Field notes"),
  art(
    "Light well",
    "courtyard",
    "Behind the old press, a new space for the neighborhood.",
    "06:15",
    "Buildings",
  ),
  art(
    "Corner room",
    "glass",
    "A reading room overlooking the river opens this weekend.",
    "14:45",
    "Buildings",
  ),
  art(
    "Common ground",
    "museum",
    "One last walk through the pavilion before the show moves north.",
    "18:20",
    "Field notes",
  ),
];
const team = names("Ari", "Noor", "Jo", "Cleo", "Nia", "Rafi", "River", "Mae");
const manuscript = [
  row(
    "The early ferry",
    "At dawn, my brother and I unlocked the ticket office. He swept the steps while I wrestled the shutter free. Across the strait, the first boat was a pale line.",
  ),
  row(
    "On deck",
    "We knew the regulars by their shoes. White boots always meant a package for the island. A pair of muddy trainers meant Sam had come running from the bus.",
  ),
  row(
    "The crossing",
    "When everyone was aboard, I untied the rope. A gust of salt wind lifted the back of my coat. The clock on the pier slipped out of view.",
  ),
];
const passage = manuscript.map(({ text }) => row(text!));
const weeks = [
  row("Mon", "14 25 18 34 23 27 32", "32", "21"),
  row("Tue", "25 12 28 24 33 30 26", "26", "37"),
  row("Wed", "9 21 33 28 18 31 42", "42", "28"),
  row("Thu", "12 8 15 6 10 14 16", "16", "24"),
  row("Fri", "33 18 42 32 24 34 38", "38", "29"),
  row("Sat", "52 39 51 43 46 34 59", "59", "36"),
  row("Sun", "44 36 40 25 19 22 31", "31", "48"),
];
const destinations = [
  art("Lisbon", "stack", "Mirrors of light on the river.", "May 2", "Portugal"),
  art("Marseille", "cove", "The ferries came in just before noon.", "May 9", "France"),
  art("Genoa", "arches", "We followed the arches to a little pastry shop.", "May 12", "Italy"),
  art("Split", "shore", "An evening on the promenade.", "May 16", "Croatia"),
];
const project = [
  row("Print the stall signs", "Ira", "Wed", "Active"),
  row("Book the sound check", "Maya", "Thu", "Active"),
  row("Confirm the food trucks", "You", "Mon", "Done"),
  row("Test the lanterns", "You", "Fri", "Planned"),
  row("Send the vendor map", "Ira", "Tue", "Done"),
  row("Mark the bike parking", "Noor", "Sat", "Planned"),
];
const samples: Partial<Record<Addition, Partial<Part>>> = {
  crm: set("Relay"),
  workspace: set("Night Market", project),
  stoplist: set("Show and tell", values({ Welcome: 2, "Artist talk": 10, Questions: 5 })),
  priority: set("Which comes first?", project.slice(0, 4)),
  weekly: set("Open studio", [
    row("Sketch walk", "", "09:30", "Mon"),
    row("Printing", "", "13:00", "Tue"),
    row("Critique", "", "16:00", "Fri"),
    row("Bookbinding", "", "11:00", "Sat"),
  ]),
  daybook: set(
    "A day in the studio",
    values({ Sketching: 90, Break: 15, Printing: 120, Lunch: 45, Binding: 90 }),
  ),
  timesheet: set("Hours this week", names("Field guide", "Night market", "Open studio")),
  meeting: set("Find a time", team.slice(0, 4)),
  timezones: set(
    "Meet across time zones",
    values({ Lisbon: 0, "Cape Town": 2, "New Delhi": 5.5, Dhaka: 6, Tokyo: 9 }),
  ),
  dategap: set("How many days?"),
  intervals: set("Work and rest"),
  hourglass: set("A minute of quiet"),
  counters: set("At the gate", names("Adults", "Students", "Children")),
  goalboard: set("Spring milestones", values({ Sketches: 30, Prints: 16, Exhibitions: 5 })),
  routine: set("Morning pages", [
    row("Set the scene", "Find a quiet spot and open your notebook."),
    row("Write freely", "Write for ten minutes without editing."),
    row("Circle one idea", "Choose a line to carry into your day."),
  ]),
  rotation: set("On duty", team.slice(0, 5)),
  waterclock: set("A day in hours", values({ Sleep: 8, Work: 7, Meals: 2, Play: 3, Travel: 1 })),

  breadcrumbs: set("In the archive", [
    row("Studio", "Our shared workshop."),
    row("Library", "Books, prints and field notes."),
    row("Prints", "Small editions on handmade paper."),
    row("Seascapes", "Six studies of the coast."),
  ]),
  dock: set("Studio shelf", [
    row("Journal", "Collect drawings from the field."),
    row("Camera", "Review the last set of contact prints."),
    row("Music", "Tonight’s listening room is open at six."),
    row("Mail", "Two invitations to the autumn show."),
  ]),
  commands: set("Quick actions"),
  minimap: set("Find your place"),
  sitemap: set("Explore the site"),
  toc: set("In this issue"),
  quickfind: set("Search this page"),
  megapanel: set("Explore"),
  splitter: set("Two studies", pictures.slice(0, 2)),
  treepicker: set("Project files", studio),
  dualpick: set("Invite the team", team),
  tagsinput: set("Find your interests", names("Print", "Music", "Textiles", "Illustration", "Photography")),
  rangefield: set(
    "Find a print",
    values({ Tide: 18, Cloud: 42, Petal: 32, Summit: 64, Crossing: 27, Ripple: 58 }),
  ),
  progressform: set(
    "Plan your visit",
    names("What would you like to learn?", "Who is coming along?", "When would you like to visit?"),
  ),
  preferences: set("Your preferences", [
    row("Weekly digest", "Get a summary of highlights."),
    row("New editions", "Hear about fresh print runs."),
    row("Workshop reminders", "A reminder before each event."),
  ]),
  alertcenter: set("Updates", [
    row("First proof ready", "Ira shared three cover options.", "10:12", "Project"),
    row("Your invitation", "The summer studio opens on Friday.", "09:45", "Event"),
    row("New comment", "Noor left notes on the fold-out map.", "Yesterday", "Project"),
  ]),

  loupe: set("Look closer", [], "leaf"),
  darkroom: set("Develop a print", [], "fjord"),
  slices: set("Six views", pictures),
  panhead: set("Follow the ridge", [], "alpine"),
  lightbox: set("Mark your selects", pictures),
  matting: set("On the wall", [], "bloom"),
  duotone: set("Ink trials", [], "dunes"),
  flipbook: set("Along the coast", pictures),
  exhibit: set("Hang the show", [...prints, ...studio.slice(0, 2)]),
  cropper: set("Frame a view", [], "sail"),
  photobooth: set("A day out", pictures),
  triptych: set("Three panels", [], "mist"),
  iris: set("A hidden valley", [], "falls"),
  multiexposure: set("City in bloom", [art("Street", "skyline"), art("Petals", "blossom")]),
  photopuzzle: set("Piece it together", [], "courtyard"),
  colorprint: set("Out of register", [], "concert"),

  typewriter: set(
    "Lines at dawn",
    names(
      "The morning train was almost empty.",
      "The city was still asleep.",
      "Then the river came into view.",
    ),
  ),
  kinetic: set("Resonance"),
  textmask: set("Drift", [], "swell"),
  scrambler: set("Lost in transmission", names("Signal received", "Over the horizon", "Return at dawn")),
  roundtype: set("Eastside Press"),
  splitflap: set("Next departure", [
    row("Lisbon", undefined, "09:45"),
    row("Porto", undefined, "10:10"),
    row("Faro", undefined, "10:55"),
  ]),
  monogram: set("Mira Lane"),
  typegrid: set("In the type case"),
  poetry: set(
    "Build a poem",
    names(
      "the",
      "sea",
      "a",
      "moves",
      "quietly",
      "we",
      "find",
      "light",
      "beyond",
      "morning",
      "over",
      "stone",
      "blue",
      "rain",
      "as",
      "wait",
    ),
  ),
  slidingtext: set("A place to", names("dream", "gather", "build", "explore")),
  illuminated: set("First letters", passage),
  anaglyph: set("Stereo"),
  letterpress: set("AVANT"),
  wordclock: set("Time in words"),
  quoteprinter: set("Pocket Press"),
  marqueeart: set("Open late"),

  wishlist: set("Your shortlist", prints),
  fitguide: set("Find your size", values({ XS: 44, S: 47, M: 50, L: 54, XL: 59, XXL: 64 })),
  bundle: set("Choose a print set", prints),
  ordersteps: set("Your delivery", [
    row("Packed", "In the print studio", "Mon"),
    row("On the move", "Local sorting office", "Tue"),
    row("Out for delivery", "Neighborhood route", "Wed"),
    row("At your door", "Estimated arrival", "Thu"),
  ]),
  shipping: set("Delivery options", values({ Local: 2, National: 5, International: 14 })),
  variantswatch: set("Choose a print", prints),
  giftcard: set("For someone special"),
  costbreak: set("Behind the price", values({ Materials: 14, Labor: 24, Packaging: 4, Delivery: 6 })),
  loyalty: set("The coffee club"),
  stockroom: set(
    "Stockroom",
    prints.map((p, i) => ({ ...p, meta: String([12, 4, 28][i]) })),
  ),
  returns: set("Return a print", prints),
  auctions: set("Lot 18 · Stoneware", [], "vessels"),
  lease: set("Hire a bike", [
    art("City bike", "bike", "Basket included", "12"),
    art("Road bike", "ride", "Helmet included", "24"),
  ]),
  servicepick: set("Plan your session", [
    row("Introduction", "Meet your tutor", "15"),
    row("Screen printing", "Print a small edition", "60"),
    row("Binding", "Sew a handmade book", "45"),
  ]),
  availability: set("Open studios", names("Studio A", "Studio B", "Darkroom")),
  checkout: set("Your prints", prints),

  reader: set("Strait of light", manuscript),
  footnotes: set("An annotated walk", [
    row("We met at the tide clock.", "A harbor clock tracks the time to high tide."),
    row("Below us the slipway was empty.", "Local crews used this slope to launch new boats."),
    row("Our route ended at the old yard.", "The ferry office now occupies the former sail loft."),
  ]),
  pullquotes: set("From the letters", [
    row("Cleo", "My father could tell the time by the boats."),
    row("Ari", "In my first memory of the island, it is raining."),
    row("Mae", "The tide decides when school ends."),
  ]),
  bookmarks: set("To read", studio),
  readmeter: set("Reading pace", passage),
  citations: set("Sources", [
    row("Beyond the Pier", "Ari Lee", "2021"),
    row("The Shipping Forecast", "Uma Rana", "2018"),
    row("Tidal Atlas", "Lane West", "2024"),
  ]),
  redactor: set("Find a new line", passage.slice(0, 1)),
  corrections: set("From the editor", [
    row("The ship made its way into the harbor.", "The ship entered the harbor."),
    row("As dawn broke the sky was filled with light.", "At dawn the sky turned apricot."),
    row("We were waved to by the pilot.", "The pilot waved to us."),
  ]),
  interview: set("On the water", [
    row(
      "What do you take on a crossing?",
      "A pencil, dry socks and something good to eat.",
      undefined,
      "Sam",
    ),
    row(
      "Do you have a favorite route?",
      "The afternoon boat in May, when the water is green.",
      undefined,
      "June",
    ),
    row("Where do you sit?", "By the rail. I like to see the seals.", undefined, "Sam"),
  ]),
  dispatch: set("City edition", studio),
  serialized: set("The last ferry", [
    row("The harbor", "You have one hour before the last sailing."),
    row("Walk to the pier", "The light in the ticket booth is still on."),
    row("Visit the market", "Someone is playing a violin."),
    row("Buy a ticket", "You watch the city shrink to a dot of light."),
    row("Talk to the clerk", "You find an old friend behind the glass."),
    row("Stay to listen", "The whole square begins to sing."),
    row("Take a shortcut", "You step aboard as the bell sounds."),
  ]),
  publication: set("Back issues", studio),
  byline: set(
    "Nia Lake",
    studio,
    "reading",
    "Nia writes about architecture, city gardens and the people who look after them.",
  ),
  transcript: set("Harbor voices", [
    row("Welcome to the morning crossing.", undefined, "00:00"),
    row("From here you can see the old lighthouse.", undefined, "00:04"),
    row("The first keepers lived on the island.", undefined, "00:08"),
    row("Today, the lantern is powered by the sun.", undefined, "00:12"),
  ]),
  marginalia: set("In the margins", passage),
  writing: set("Morning pages"),

  townhall: set(
    "Questions from the floor",
    names("How do you choose a paper?", "Can we visit the press?", "When is the next workshop?"),
  ),
  forum: set("Community conversations", [
    row("Print exchange", "Bring a small edition to trade this Friday."),
    row("A new studio", "What should we do with the space by the window?"),
    row("Garden club", "We have three raised beds to plant."),
  ]),
  bulletin: set("Around the neighborhood", [
    row("A box of paper", "Pick up at the library.", undefined, "Free"),
    row("Printmaking club", "Meet at four on Saturday.", undefined, "Meet"),
    row("Tool swap", "At the corner shop on Sunday.", undefined, "Meet"),
  ]),
  petboard: set("Looking for a home", [
    art("Miso", "cat", "A quiet companion for a sunny window.", undefined, "Cat"),
    art("Scout", "dog", "Happy on long walks by the river.", undefined, "Dog"),
    art("Pepper", "puppy", "Still learning to bring the ball back.", undefined, "Dog"),
  ]),
  matchmaker: set("Meet a mentor", [
    row("Mae", "Handmade books and small editions.", undefined, "Print"),
    row("River", "A decade behind the lens.", undefined, "Photo"),
    row("Noor", "From first draft to publication.", undefined, "Writing"),
  ]),
  volunteer: set("Help at the fair", [
    row("Set up", undefined, "3", "09:00"),
    row("Welcome desk", undefined, "4", "11:00"),
    row("Pack up", undefined, "2", "17:00"),
  ]),
  attendance: set("Today’s workshop", team),
  rsvps: set("Garden party", team.slice(0, 4)),
  shoutouts: set("A round of applause", team.slice(0, 5)),
  standup: set("Around the studio", team.slice(0, 4)),
  pairings: set("Workshop teams", team),
  ballot: set("Next month’s workshop", names("Bookbinding", "Screen printing", "Linocut", "Photography")),
  crowdmap: set("Dinner tables", team),
  handbook: set("In the studio", [
    row("Book your slot", "Reserve a place before you arrive."),
    row("Share materials", "Leave enough for the next person."),
    row("Clear your station", "Clean the tools and put them back."),
  ]),
  suggestions: set("Help improve the studio", names("Space", "Equipment", "Workshops", "Other")),
  orgchart: set("Inside the studio", [
    row("Ari", "Director"),
    row("Jo", "Design lead", undefined, "Ari"),
    row("Ira", "Editorial lead", undefined, "Ari"),
    row("Noor", "Designer", undefined, "Jo"),
    row("Mae", "Writer", undefined, "Ira"),
  ]),

  treemap: set(
    "Time in the studio",
    values({ Design: 35, Research: 24, Writing: 17, Editing: 14, Printing: 10 }),
  ),
  waffle: set("How people arrived", values({ Walking: 41, Bike: 28, Train: 18, Car: 13 })),
  slopechart: set("This week and last", weeks),
  stackbars: set(
    "By shift",
    weeks.map((r, i) => ({ ...r, text: String([12, 6, 15, 19, 8, 6, 21][i]) })),
  ),
  histogram: set(
    "Waiting times in minutes",
    [1, 3, 8, 2, 5, 5, 4, 7, 6, 8, 3, 4, 5, 14, 9, 12, 3, 4, 6, 7, 8, 7, 2, 5].map((v, i) =>
      row("Visitor " + (i + 1), undefined, String(v)),
    ),
  ),
  bubbleplot: set("Sessions and duration", weeks),
  sparks: set("Listening trends", weeks),
  boxplot: set("Daily visitor counts", weeks),
  flowchart: set("Where the paper goes", [
    row("Cotton", undefined, "24", "Books"),
    row("Recycled", undefined, "36", "Posters"),
    row("Cotton", undefined, "12", "Prints"),
    row("Linen", undefined, "8", "Books"),
  ]),
  roseplot: set("Traffic by day", weeks),
  bulletgraph: set("Daily targets", weeks),
  pyramid: set("Arrivals and departures", weeks),
  lollipop: set("Bikes on the bridge", weeks),
  ringseries: set("Print progress", values({ Artwork: 94, Copy: 76, Proofs: 58, Binding: 24 })),
  timetable: set("Making an issue", [
    row("Research", undefined, "3", "1"),
    row("Writing", undefined, "6", "2"),
    row("Design", undefined, "4", "5"),
    row("Printing", undefined, "2", "9"),
  ]),
  matrixplot: set("Effort and impact", [
    row("Prototype", undefined, "84", "34"),
    row("Redesign", undefined, "73", "81"),
    row("Notes", undefined, "30", "14"),
    row("Migration", undefined, "40", "72"),
  ]),

  railboard: set("Departures", [
    row("North Quay", "Local", "08:15", "2"),
    row("Airport", "Express", "08:24", "4"),
    row("Botanic Park", "Local", "08:36", "1"),
    row("Central", "Express", "09:00", "3"),
  ]),
  transit: set(
    "The green line",
    values({ "River road": 0, Central: 5, "Market street": 2, Stadium: 4, Terminal: 6 }),
  ),
  flightpass: set("Westbound", [
    row("Dhaka", undefined, "07:30", "DAC"),
    row("Doha", undefined, "11:10", "DOH"),
    row("Lisbon", undefined, "17:45", "LIS"),
  ]),
  packing: set("Pack light", values({ Camera: 640, Notebook: 180, Tripod: 1200, Bottle: 510, Jacket: 380 })),
  trailprofile: set(
    "Ridge walk",
    values({ Trailhead: 315, Stream: 252, Lookout: 684, Saddle: 450, Summit: 912, Hut: 590 }),
  ),
  compassrose: set("On the horizon", values({ Harbor: 24, Beacon: 115, Island: 208, Cliffs: 286 })),
  postmarks: set("Along the coast", destinations),
  phrasebook: set("A little Portuguese", [
    row("Good morning", "Bom dia", undefined, "Greeting"),
    row("How much?", "Quanto custa?", undefined, "Shop"),
    row("Where is the train station?", "Onde fica a estação de comboios?", undefined, "Travel"),
    row("Good evening", "Boa noite", undefined, "Greeting"),
  ]),
  mileage: set("Along the coast", values({ Lighthouse: 24, Inlet: 48, "Old port": 18, Camp: 62 })),
  lodging: set("Find a room", [
    art("Pool house", "pool", "A garden terrace for two.", "$120", "2"),
    art("Courtyard", "courtyard", "Two bedrooms and a sunny kitchen.", "$180", "4"),
    art("Bay cottage", "cove", "Overlooks the bay.", "$260", "6"),
  ]),
  postbox: set("Notes from the road", destinations),
  moonphase: set("A lunar month"),
  daylight: set("Hours of sun"),
  tidepool: set("An imaginary harbor"),
  windfield: set("A week of wind", values({ N: 14, NE: 24, E: 18, SE: 8, S: 4, SW: 11, W: 9, NW: 12 })),
  fieldguide: set("Walk in the garden", [
    art("Daisy", "daisy", "Look for the ring of white rays.", undefined, "Flower"),
    art("Pines", "pines", "Needles stay green through winter.", undefined, "Tree"),
    art("Rose", "rose", "Follow the scent to the north wall.", undefined, "Flower"),
    art("Lily", "lily", "Look for six prominent stamens.", undefined, "Flower"),
  ]),

  lights: set("Lights out"),
  pathfinder: set("Find the exit"),
  codebreaker: set("Secret sequence"),
  crosssum: set("Sum squares"),
  matchmakerword: set("Unscramble", [
    row("tides", "They rise and fall."),
    row("ferry", "A boat that keeps a schedule."),
    row("island", "Water on all sides."),
  ]),
  hangtiles: set("Words in a wheel", names("shore", "rose", "shoe", "horse", "ore", "her")),
  reactiontest: set("On your mark"),
  typingrace: set("Type along", passage),
  recall: set("Follow the pattern"),
  nonogram: set("Hidden picture"),
  sudoku: set("Mini squares"),
  balance: set("In balance"),
  pipes: set("Connect the flow"),
  tangram: set("Make a mosaic"),
  pairwords: set("Match the pairs", [
    row("Red", "Rouge"),
    row("Yellow", "Jaune"),
    row("Blue", "Bleu"),
    row("Green", "Vert"),
  ]),
  arithmetix: set("Quick sums"),
};

export function sample(kind: Addition): Partial<Part> {
  const label = additions[kind].label;
  return structuredClone(samples[kind] ?? set(label[0].toUpperCase() + label.slice(1)));
}
