import type { ImageId } from "./images.ts";

// Rank the subject before the asset name. Many IDs are ordinary words:
// "bar" can refer to navigation, "club" to a book club and "ride" to a dog.
const subjects: [RegExp, ImageId[]][] = [
  [/\b(?:ramen|noodle bar)\b/, ["ramen", "broth", "noodles"]],
  [/\b(?:pizza(?:s|ria)?|pizzerias?)\b/, ["pizzaslice", "pizzapie", "pizzadough", "pizza"]],
  [
    /\b(?:pasta|trattoria|italian (?:restaurant|food|cooking|bistro|cuisine))\b/,
    ["pastaroller", "pasta", "tagliatelle", "pesto", "noodles"],
  ],
  [/\b(?:doughnuts?|donuts?)\b/, ["donuts", "glazed", "displaycase"]],
  [/\b(?:burgers?|diners?|hamburgers?)\b/, ["burger", "lunch"]],
  [/\b(?:vineyards?|wine(?:ry|ries)?|winemakers?)\b/, ["vineyard", "winetasting"]],
  [
    /\b(?:dog(?:s|gy)?|pupp(?:y|ies)|retrievers?|canine|dogwalking|kennels?)\b/,
    ["dog", "retriever", "puppy", "furball", "dogpark", "ride"],
  ],
  [/\b(?:sneakers?|shoe(?:s| shop| store)|footwear|trainers? store)\b/, ["trainers", "sneakers", "kicks"]],
  [
    /\b(?:clothes|clothing|apparel|streetwear|fashion|thrift (?:store|shop)|menswear|womenswear)\b/,
    ["boutique", "clothes", "hangers", "menswear", "trainers"],
  ],
  [/\b(?:barbers?|barber ?shops?|hair (?:salon|studio)|haircuts?)\b/, ["barber", "barberchair"]],
  [/\b(?:surf(?:ers?|ing|board\w*)?|surf school)\b/, ["surfbreak", "surfshop", "wipeout"]],
  [/\b(?:murals?|graffiti|street art)\b/, ["mural", "artist", "painter"]],
  [/\b(?:community garden|allotments?)\b/, ["allotment", "greenery", "gardenpath"]],
  [
    /\b(?:yoga|mindfulness|meditation|wellness retreat)\b/,
    ["stillness", "sunsetyoga", "groupclass", "beachyoga", "zen"],
  ],
  [
    /\b(?:lifting|weights|weightlifting|gym|workouts?|strength training|bodybuilding|dumbbells?)\b/,
    ["weightroom", "dumbbells", "fitness", "lockers"],
  ],

  [/\b(?:ballroom|tango|salsa danc\w*|swing danc\w*)\b/, ["twirl", "ballroom", "dancestudio"]],
  [
    /\b(?:dance (?:studios?|academ\w+|schools?|classes|troupe|lessons?|workshops?|rehearsal)|dancers?|ballerina|ballet|modern dance|choreograph\w*)\b/,
    ["ballet", "dancestudio", "ballerina", "movement", "rehearsal", "twirl"],
  ],
  [
    /\b(?:tea|chai|matcha|teahouse|teashop|oolong|sencha)\b/,
    ["teahills", "teacup", "tea", "matcha", "harvest", "gyokuro"],
  ],
  [
    /\b(?:cakes?|gateau|patisserie|confectionery|desserts?)\b/,
    ["gateau", "slice", "cake", "sundae", "cupcakes"],
  ],
  [
    /\b(?:music festival|concerts?|festival stage|bands?|gigs?|rock music|punk festival)\b/,
    ["mainstage", "liveguitar", "concert", "strings", "festival", "performer", "stage"],
  ],
  [/\b(?:cabin|lodges?|skiing|ski resort|chalet|ski school)\b/, ["cabin", "snow", "glacial"]],
  [/\b(?:fox(?:es)?|vixen)\b/, ["fox", "vixen"]],
  [/\b(?:otters?)\b/, ["otter", "riverotter"]],
  [/\b(?:owls?|birdwatch\w*)\b/, ["barnowl"]],
  [/\b(?:bears?|grizzl(?:y|ies))\b/, ["grizzly", "meadowbear"]],
  [/\b(?:safaris?|elephants?|savannas?|giraffes?)\b/, ["elephants", "giraffe", "tusks", "hide"]],
  [
    /\b(?:wildlife|zoo|safari park|animal sanctuary|wild animals?)\b/,
    ["fox", "barnowl", "grizzly", "otter", "elephants", "giraffe", "riverotter", "butterfly", "rabbit"],
  ],
  [/\b(?:horse(?:s|back)?|equestrian|riding stables?)\b/, ["horses", "herd"]],
  [
    /\b(?:toy(?:s| store)?|playroom|montessori|kindergarten)\b/,
    ["minis", "toytrain", "planes", "roadster", "rocker", "puzzlebox", "tracks"],
  ],
  [/\b(?:woodwork\w*|carpent\w*|cabinetmak\w*|wood shop)\b/, ["shavings", "tools", "interior"]],
  [
    /\b(?:weav(?:ing|ers?)|textiles?|sewing|fabrics?|looms?)\b/,
    ["bolts", "loom", "weave", "woven", "textile", "fabric"],
  ],
  [/\b(?:golf(?:ing|ers?)?)\b/, ["golf"]],
  [
    /\b(?:wild ?flowers?|meadows?|pollinator\w*)\b/,
    [
      "bluebells",
      "butterfly",
      "pinkfield",
      "daisies",
      "poppies",
      "heather",
      "dandelion",
      "daisy",
      "blossom",
      "rose",
      "lily",
    ],
  ],
  [
    /\b(?:bouldering|climbing) (?:gym|hall|club|centre|center|wall)\b/,
    ["wallclimb", "boulder", "gymwall", "climbing"],
  ],
  [
    /\b(?:climb(?:ers?|ing)?|bouldering|alpinist)\b/,
    ["climber", "climbing", "ascent", "wallclimb", "boulder", "summitlight"],
  ],
  [/\b(?:scuba|divers?|diving|snorkell?ing|dive shop)\b/, ["diver", "shoal", "turtle", "coral", "jelly"]],
  [
    /\b(?:aquariums?|marine life|coral reefs?|oceanarium|sea life|jellyfish)\b/,
    ["aquarium", "jelly", "jellyfish", "shoal", "turtle", "coral"],
  ],
  [
    /\b(?:cats?|kitty|kittens?|feline|tabby|meow|catfit)\b/,
    ["tabby", "kitten", "ginger", "kitty", "shadow", "cat"],
  ],
  [/\b(?:boxing|martial arts|sparring)\b/, ["gloves", "sparring", "boxer", "fitness"]],
  [/\b(?:ice skat\w*|skating rink|speed skat\w*)\b/, ["skate", "frost", "snow"]],
  [/\b(?:chess|board games?)\b/, ["chess", "blocks"]],
  [/\b(?:perfume|perfumery|fragrance|scent)\b/, ["flacon", "lavender", "rose", "citrus", "candle"]],
  [/\b(?:sushi|maki|omakase|nigiri)\b/, ["maguro", "nigiri", "sushi", "omakase", "chef"]],
  [
    /\b(?:florists?|bouquets?|flower (?:shop|market)|floral)\b/,
    ["roses", "bouquet", "flowerstore", "freshcuts", "orchids", "rose", "blossom", "springbud", "sunflowers"],
  ],
  [/\b(?:beekeep\w*|bees?|honey|apiary)\b/, ["bees", "daisy", "meadow", "lavender"]],
  [
    /\b(?:stargaz\w*|astrophotog\w*|astrono\w*|planetarium|galax\w*|outer space)\b/,
    ["milkyway", "nightlake", "orbit", "rocket", "galaxy", "crescent"],
  ],
  [/\b(?:space (?:agency|launch|program)|rockets?)\b/, ["rocket", "orbit", "moon"]],
  [/\b(?:classical music|symphony|orchestras?|chamber music)\b/, ["orchestra", "piano", "hall"]],
  [
    /\b(?:interior design|furniture|home decor|renovation|interiors)\b/,
    ["interior", "loft", "stay", "windowseat", "linen"],
  ],
  [
    /\b(?:stationery|notebooks?|journaling|diary)\b/,
    ["stationery", "journal", "flatlay", "inkpen", "pencils", "paper"],
  ],
  [
    /\b(?:postage|letters? by mail|mailbox|post office|postcards?|pen pals?)\b/,
    ["postbox", "stamp", "journal", "inkpen"],
  ],
  [/\b(?:kids? art|school supplies)\b/, ["colours", "blocks", "pencils", "paint"]],
  [/\b(?:darkroom|film photography|analog photography|camera store)\b/, ["darkroom", "film", "slr", "lens"]],
  [
    /\b(?:art supplies|painting|art studio|painters?|drawing class)\b/,
    ["artist", "painter", "paint", "indigo", "pencils", "frames"],
  ],
  [/\b(?:typing|keyboards?|keycaps?)\b/, ["keycaps", "keyboard", "typewriter", "mouse"]],
  [
    /\b(?:co[- ]?working|web design|software studio|workspace rental|agency portfolio)\b/,
    ["mouse", "flatlay", "designroom", "workstation", "studio"],
  ],

  [/\b(?:mountain bik\w+|mtb|trail rid\w+)\b/, ["mountainbike", "trailbike", "gravel"]],
  [
    /\b(?:cycl(?:ing|ists?|e|es)|bicycl\w*|bik(?:e|es|ing|ers?)|peloton)\b/,
    [
      "pace",
      "boulevard",
      "oakride",
      "pedal",
      "peloton",
      "bikeclub",
      "cityride",
      "parklane",
      "commute",
      "bikerack",
      "parking",
      "gravel",
      "mountainbike",
      "artbike",
      "trailbike",
      "bike",
    ],
  ],
  [
    /^(?=.*\b(?:jog\w*|running|runners?|marathon)\b)(?=.*\b(?:coast\w*|shore\w*|beach|seaside|waterfront|ocean)\b)/,
    ["beachrun"],
  ],
  [
    /\b(?:jog\w*|running|runners?|marathon|sprint(?:er|ing)?)\b/,
    ["racing", "runner", "beachrun", "stadium", "track"],
  ],
  [/\b(?:spa|skincare|skin care|cosmetics|beauty)\b/, ["cream", "dew", "lavender", "candle"]],
  [/\b(?:pilates|yoga|fitness|workout|gym)\b/, ["studiofit", "fitness", "racing", "track"]],
  [/\b(?:ice ?cream|gelato|sundae)\b/, ["gelato", "chocolate", "lychee", "cupcakes"]],
  [
    /\b(?:breads?|sourdough|loaves?|loaf|bakery|bakers?)\b/,
    ["sourdough", "displaycase", "breadshop", "bread", "butter", "viennoiserie", "croissant"],
  ],
  [
    /\b(?:jazz|sax(?:ophone)?|brass|trumpet)\b/,
    ["saxophone", "horns", "livejazz", "sax", "performer", "trumpet", "session", "piano"],
  ],
  [
    /\b(?:vinyl|record (?:shop|store|collection|sleeves?|label)|lps?)\b/,
    ["digging", "crates", "needle", "recordshop", "lp", "turntable", "vinyl"],
  ],
  [
    /\b(?:dj|disco|night ?club|rave|clubbing|dance music)\b/,
    ["club", "dj", "dancefloor", "mirrorball", "analog", "beams"],
  ],
  [
    /\b(?:radio|broadcast|podcast|recording studio|mixtape)\b/,
    ["broadcast", "recording", "reel", "cassette", "soundroom", "mixtape"],
  ],
  [
    /\b(?:print(?:ing)? (?:shop|press|studio)|letterpress|typesett\w*|bindery|risograph)\b/,
    ["typewriter", "indigo", "inkpen", "bindery", "pages", "print"],
  ],
  [
    /\b(?:book(?:s|shop|store|shelf)?|library|book club|literary)\b/,
    ["bookroom", "bindery", "reading", "folio", "pages"],
  ],
  [
    /\b(?:coffee|café|cafe|espresso|roast(?:ery)?)\b/,
    [
      "latte",
      "latteart",
      "roast",
      "cortado",
      "coffeehouse",
      "espresso",
      "grinder",
      "counter",
      "iced",
      "coffeebeans",
      "windowseat",
      "beans",
    ],
  ],
  [
    /\b(?:restaurant|brunch|bistro|dining|supper|dinner|kitchen)\b/,
    ["dining", "brunch", "chef", "friendsmeal", "fire", "plates", "kitchen"],
  ],
  [
    /\b(?:wedding|bridal|brides?|bridegroom|nuptials)\b/,
    ["wedding", "aisle", "plates", "bouquet", "blossom"],
  ],
  [
    /\b(?:clay|ceramic\w*|pottery|kiln)\b/,
    [
      "vessels",
      "throwing",
      "wheel",
      "stoneware",
      "fired",
      "stilllife",
      "kiln",
      "chalice",
      "pottery",
      "jug",
      "china",
    ],
  ],
  [
    /\b(?:greenhouse|plant(?:s| shop)?|garden\w*|botanic\w*)\b/,
    ["greenhouse", "gardenpath", "orchids", "succulent", "cactus", "dew", "lavender"],
  ],
  [
    /\b(?:camp(?:ing|site)?|trekk?ing|outdoors?|hiking|mountaineering)\b/,
    [
      "camp",
      "trailhead",
      "ridges",
      "basecamp",
      "hike",
      "fireside",
      "horizonview",
      "footpath",
      "embers",
      "cabin",
    ],
  ],
  [
    /\b(?:sculpture|galler(?:y|ies) (?:opening|exhibit\w*)|art gallery|exhibition|museum)\b/,
    ["exhibit", "shows", "frames", "museum", "hall", "paint"],
  ],
  [/\b(?:hotel|rooms?|villa|retreat|bnb|resort)\b/, ["retreat", "stay", "pool", "lagoon", "loft"]],
  [/\b(?:sailing|sailboats?|regatta|yacht\w*)\b/, ["regatta", "sail", "estuary", "harbor"]],
  [/\b(?:repair|fix[- ]it|maker ?space)\b/, ["tools", "workroom", "circuit", "chips"]],
];

// Use the setting to distinguish related subjects before choosing a
// composition. For example a climbing gym needs an indoor photo.
export function settingImages(prompt: string): readonly ImageId[] {
  if (/\b(?:bike|cycl(?:e|ing)|bicycle) (?:shop|store|rental|repair|mechanic)\b/i.test(prompt))
    return ["spokes", "twowheels", "bikerack"];
  if (
    /\b(?:cycl(?:ing|ists?|e|es)|bicycl\w*|bikes?|biking)\b/i.test(prompt) &&
    !/\b(?:race|racing|competitive|velodrome|peloton|mountain bik\w*|mtb|gravel)\b/i.test(prompt)
  ) {
    if (/\b(?:night|moonlight|evening|nighttime)\b/i.test(prompt)) return ["nightbike", "pedal"];
    if (
      /\b(?:neighbou?rhood|community|leisure|social|casual|commute\w*|city|family|weekends?)\b/i.test(prompt)
    )
      return /\b(?:commut\w*|infrastructure|bike lanes?)\b/i.test(prompt)
        ? ["commute", "cycleway", "parklane", "cityride"]
        : ["oakride","cityride","boulevard","pace","parklane","cycleway"];
  }
  if (/\b(?:indoor (?:rock )?climb\w*|(?:climbing|bouldering) (?:gym|hall|centre|center))\b/i.test(prompt))
    return ["wallclimb", "boulder", "gymwall"];
  if (/\b(?:ice climb\w*|alpine climb\w*|mountaineering|alpinist)\b/i.test(prompt))
    return ["summitlight", "ascent", "glacial"];
  if (
    /\b(?:dance (?:studios?|academ\w+|schools?|classes|lessons?|workshops?)|learn to dance)\b/i.test(
      prompt,
    ) &&
    !/\b(?:ballet|ballerina|ballroom|salsa|swing|tango)\b/i.test(prompt)
  )
    return ["dancestudio", "rehearsal", "movement"];
  return [];
}

export function subjectImages(query: string) {
  const text = query
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const ranked = subjects.filter(([match]) => match.test(text)).map(([, ids]) => ids);
  // Interleave the groups for combined briefs, e.g. a bookshop with a café.
  const picks = new Set<ImageId>(settingImages(text));
  for (let i = 0; i < Math.max(0, ...ranked.map((ids) => ids.length)); i++)
    for (const ids of ranked) if (ids[i]) picks.add(ids[i]);
  return [...picks];
}
