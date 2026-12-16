import type { Kind, Style } from "../design.ts";
import { isAddition, additions } from "../sets/index.ts";

// Map jobs expressed in everyday language to a few tools. The component
// catalog remains the source of truth for their names, styles and options.
type Use = [RegExp, Kind[], string?];
// prettier-ignore
const uses: Use[] = [
  [/\b(?:crm|(?:sales|deals?|revenue) (?:crm|pipeline|tracker|operations|management|workspace|forecast|analytics)|customer relationship management|(?:manage|track) (?:my |the |our )?(?:sales|deals|prospects|leads|opportunities))\b/,["crm"],"Use a single crm for live sample deals, filters, reports, accounts and follow-ups. One view at a time. Preserve the crm id when editing and change its variant instead of generating unrelated charts or tables."],
  [/\b(?:kanban|work ?spaces?|(?:manag(?:e|ing)|track(?:ing)?|organi[sz](?:e|ing)|plan(?:ning)?|keep track of) (?:(?:a|our|my|the|team's|team|freelance) ){0,3}(?:projects?|tasks?|to[ -]?dos?)|project (?:hub|tracker|board|management|manager|planner)|project tasks?|sprint|tasks? (?:board|planner|manager|management|tracking|tracker|list|calendar)|(?:task|project) assignments?|(?:team|studio) workload|assign (?:projects?|tasks?)|reschedul(?:e|ing) (?:jobs|tasks|projects)|team (?:board|planner)|plan (?:my|the|our)(?: team'?s)? week|to[ -]?do app)\b/, ["workspace","priority","stoplist","standup","weekly","goalboard"], "Use one workspace for multiple views of the same tasks. Give its rows specific owners, days and stages."],
  [/\b(?:time ?box|time block|(?:organi[sz]e|plan|structure|arrange) (?:my|the) day|morning routine|daily (?:planner|routine)|habit|personal productivity|day plan)/,["daybook","routine","weekly","priority","waterclock","goalboard"]],
  [/\b(?:shift|duty|chores?|rota|roster|on call|volunteer)/,["rotation","weekly","attendance","volunteer","pairings","timezones"]],
  [/\b(?:remote (?:teams?|work)|distributed|sync up|meetings?|time ?zones?|stand[ -]?up|availability poll)/,["meeting","timezones","stoplist","standup","orgchart","timesheet"]],
  [/\b(?:expenses?|spending|monthly budget|budget(?:ing)? (?:app|software|planner|dashboard)|track my money|cash flow|personal finances?)\b/,["budget","costbreak","sparks","stackbars","counters"],"Use budget for editable expense categories and totals."],
  [/\b(?:(?:estimate|price|cost out) (?:my |a |the )?(?:project|job|order)|cost estimat|quote builder)/,["estimate","costbreak","calculator"]],
  [/\b(?:(?:weekly|meal|week) planner|plan (?:my |our |the )?(?:meals|menus)|weekly (?:schedule|agenda|menu))\b/,["weekly","daybook","routine"]],
  [/\b(?:track(?:ing)? (?:my )?(?:hours|time)|billable|hourly|freelanc|time log|time ?sheet|invoic)/,["timesheet","estimate","mileage","costbreak","dategap"]],
  [/\b(?:pomodoro|count up|workout|rest timer|intervals?|training plan|time trials?|streaks?)/,["intervals","counters","hourglass","routine","reactiontest","weekly"]],
  [/\b(?:file (?:explorer|manager|browser)|folders?|organize files|desktop (?:os|app)|window manager|operating system|productivity suite)/,["treepicker","dock","breadcrumbs","splitter","commands","quickfind","preferences"]],
  [/\b(?:control (?:panel|center)|settings|preferences|account dashboard|onboarding|notification|inbox|multiple steps?|multi[- ]?step)/,["preferences","alertcenter","progressform","tagsinput","dualpick","rangefield"]],
  [/\b(?:wayfinding|site ?map|section (?:nav|index)|help center|docs?|documentation|handbook|knowledge base|directory of|search (?:my|this|the) (?:site|page))\b/,["quickfind","toc","megapanel","minimap","sitemap","handbook","commands"]],
  [/\b(?:image (?:effects|editor|filters?)|photo (?:effects|editor|studio)|analog film|darkroom|printmaking|photographic process|posterize)/,["darkroom","cropper","duotone","colorprint","multiexposure","slices","halftone"]],
  [/\b(?:photograph|photo gallery|photobook|photo book|photos\b|art exhibit|print gallery|museum|exhibition)/,["lightbox","panhead","triptych","matting","loupe","exhibit","iris"]],
  [/\b(?:photo booth|scrapbook|photo strip|flip ?book|party favors?|picture puzzle)/,["photobooth","postmarks","flipbook","photopuzzle","postcard"]],
  [/\b(?:kinetic|moving text|motion design|type animation|animated (?:letters?|words?|type)|text effects?|marquee|led sign)/,["kinetic","typewriter","textmask","splitflap","scrambler","slidingtext","anaglyph","marqueeart"]],
  [/\b(?:type foundry|typograph|lettering|typeface|fonts?|print shop|monogram|wordmark|letterpress|type specimen)/,["typegrid","letterpress","monogram","roundtype","illuminated","specimen","textmask"]],
  [/\b(?:clock face|fancy clock|word clock|tell (?:the )?time|wall clock)/,["wordclock","splitflap","timezones","hourglass"]],
  [/\b(?:checkout|online (?:store|shop)|shopping|cart\b|e[- ]?commerce|storefront|retail|shop\b)/,["products","checkout","wishlist","shipping","bundle","loyalty","coupon"],"If requested, connect checkout and the coupon to a single products section. Keep purchases simulated."],
  [/\b(?:fashion|shoes?|clothes|denim|jewel|streetwear|sneakers?|fit guide|apparel|clothing|wardrobe|fabric swatch)/,["variantswatch","fitguide","wishlist","lookbook","products","returns"]],
  [/\b(?:inventory|stock levels?|warehouse|auction|order (?:tracking|status)|fulfillment|delivery|shipments?|parcel|return policy)/,["stockroom","ordersteps","shipping","returns","auctions","costbreak"]],
  [/\b(?:appointment|reserve a|reservation|appointment (?:form|page)|book (?:a|an)|salon|barber|rental|freelance services)/,["availability","servicepick","reservation","lease","estimate","hours"]],
  [/\b(?:gift (?:card|shop)|rewards?|frequent buyer|special offer|loyalty|coffee club)/,["giftcard","loyalty","bundle","coupon","products"]],
  [/\b(?:writing (?:app|desk|space|tool|studio|pad|stories|short stories|a novel)|write (?:a|my)|writer'?s? (?:desk|tool)|(?:app|editor|tool) for (?:writers|writing)|distraction.free|note[ -]?taking|drafting|text editor)/,["writing","marginalia","readmeter","notes","reader","typewriter"]],
  [/\b(?:book club|library|reading|e[- ]?book|novel|chapter|short fiction|bookmarks?|poetry|poems?)/,["reader","bookmarks","serialized","marginalia","poetry","quoteprinter","readmeter"]],
  [/\b(?:academic|annotations?|endnotes?|scholar|research|citations?|bibliograph|study guide|essay|white ?paper|sources\b)/,["footnotes","citations","marginalia","reader","redactor","toc"]],
  [/\b(?:magazine|news(?:paper|room|letter)?\b|literary journal|journalis|publication|press release|editorial|investigat)/,["publication","byline","pullquotes","corrections","dispatch","interview","redactor"]],
  [/\b(?:podcast|interview|dialogue|transcript|episode|broadcast)/,["transcript","interview","pullquotes","playlist","bookmarks"]],
  [/\b(?:community|neighbo[u]?rhood|local group|notice ?board|message ?board|social network|town hall|bulletin|discussion|civic|forum)/,["forum","bulletin","townhall","volunteer","ballot","suggestions","crowdmap"]],
  [/\b(?:adopt|animal shelter|rescue (?:cat|dog)|foster pet)/,["petboard","matchmaker","volunteer","directory"]],
  [/\b(?:mentoring|mentors?|mentee|matching|networking|organi[sz]ation|team (?:intro|hub|directory)|company (?:directory|intranet)|employee)/,["orgchart","matchmaker","pairings","shoutouts","handbook","standup"]],
  [/\b(?:rsvps?|guest list|vote|voting|elections?|headcount|attendees|turnout|check.in desk|registration|reunion)/,["rsvps","attendance","ballot","crowdmap","poll"]],
  [/\b(?:rail|train|transit|metro|commute|bus (?:routes?|station)|travel planner|subway|flights?|airline|boarding pass|public transport)/,["railboard","transit","flightpass","timezones","mileage","splitflap"]],
  [/\b(?:trip|journey|road trip|backpack|travell?ing|travel guide|hotel|itinerary|vacation|luggage|packing|excursion)/,["itinerary","packing","lodging","phrasebook","mileage","postmarks","postbox"]],
  [/\b(?:outdoors?|hiking|trek|biking|mountain|trails?|field guide|wildlife|birding|botan|camping|exploration|orienteering)/,["trailprofile","compassrose","fieldguide","daylight","windfield","packing"]],
  [/\b(?:astronom|moon|lunar|tides?|tide chart|weather|sun(?:rise|set)|daylight|wind (?:speed|map)|sailing|surfing)/,["moonphase","daylight","tidepool","windfield","compassrose"]],
  [/\b(?:business intelligence|dashboard|analytics|metric|data (?:story|vis|explor)|kpi|sales data|insights?|financial report)/,["dashboard","sparks","slopechart","treemap","bulletgraph","stackbars","waffle","table"]],
  [/\b(?:distribution|survey results?|cohort|statistic|outliers?|population|visuali[sz]e|measurements?|frequenc|correlation)/,["histogram","boxplot","bubbleplot","pyramid","lollipop","matrixplot","ringseries"]],
  [/\b(?:process map|paths? through|connections?|diagram|flow ?chart|activity (?:heat|map)|seasonal|comparisons?|radial chart)/,["flowchart","timetable","roseplot","slopechart","stackbars","lollipop"]],
  [/\b(?:logic|brain teaser|puzzle|riddles?|arcade|game room|mini.games?|playroom|game collection)/,["lights","pathfinder","nonogram","sudoku","pipes","tangram","recall","codebreaker"]],
  [/\b(?:word (?:game|puzzle|play)|typing|spelling|vocabulary|anagram|guessing|memory training|reflex)/,["typingrace","matchmakerword","hangtiles","pairwords","recall","reactiontest"]],
  [/\b(?:number (?:game|puzzle)|arithmetic|mental math|math (?:game|challenge)|problem solving|maths? quiz)/,["arithmetix","crosssum","balance","sudoku","codebreaker"]],
  [/\b(?:creative coding|generative|procedural|geometr(?:ic|y)|math art|visual playground|art lab|motion graphics|interactive (?:visuals?|art)|digital art|op art)/,["spirograph","kaleidoscope","moire","attractor","tessellation","voronoi","polarrose","fractal"]],
  [/\b(?:particles?|physics|wave(s|form)?\b|simulator|oscillat|interactive (?:math|science)|wireframe|3d model|math lab)/,["wireform","ripples","lissajous","attractor","bezier","polarrose"]],
  [/\b(?:drawing|draw (?:my|a)|pixel art|paint|textile|fabric|woven|weav|design tools?|poster design|illustration|pattern maker)/,["symmetry","pixelart","loom","halftone","drawing","bezier","tessellation"]],
  [/\b(?:make (?:a )?(?:beat|music)|music app|beat ?mak|drum|synth|sound (?:design|lab|studio)|music (?:production|studio|lab|maker|playground)|instrument|jam (?:room|session)|electronic music)/,["drumkit","mixer","modular","theremin","arpeggiator","sequencer","piano"]],
  [/\b(?:music (?:theory|practice|lessons?)|musicians?|tuning|pitch|rhythm|chords?|practi[cs]e (?:music|piano|guitar)|songwrit|guitar|piano)/,["metronome","tuner","eartrainer","scales","chordwheel","harmony","guitar","bass"]],
  [/\b(?:ambient|meditation|soundscape|wind chimes|music box|relaxation|lullab|harp|gentle sounds)/,["chimes","musicbox","harp","theremin","breathing"]],
];

// Only the top matches broaden an implicit request. Explicitly mentioned
// components always take precedence and are never cut off by this limit.
export function toolsFor(prompt: string) {
  const text = prompt.toLowerCase().replaceAll("’", "'");
  const groups = uses.filter(([pattern]) => pattern.test(text)).slice(0, 3);
  const kinds = new Set<Kind>();
  for (let i = 0; i < 8 && kinds.size < 10; i++) {
    for (const [, options] of groups) if (options[i] && kinds.size < 10) kinds.add(options[i]);
  }
  const styles = new Set<Style>();
  for (const kind of kinds) if (isAddition(kind)) styles.add(additions[kind].style);
  return { kinds: [...kinds], styles: [...styles], hint: groups.find(([, , hint]) => hint)?.[2] };
}

// Distinguish a request to do the work from a landing page about the work.
// Explicit pages still get the relevant tools in the planner's shortlist.
export function wantsApp(input: string) {
  const s = input.toLowerCase().replaceAll("’", "'");
  if (
    /\b(?:no |without (?:a |any )?)(?:landing page|homepage|marketing sections?)\b/.test(s) &&
    /\b(?:just|only|controls|workspace|tool|studio|editor)\b/.test(s)
  )
    return true;
  if (
    /\b(?:web ?site|portfolio|landing page|home ?page|brand|storefront|fan ?site|marketing|about (?:the |an? )?app)\b/.test(
      s,
    )
  )
    return false;
  return /\b(?:crm|deals? pipeline|sales pipeline|app(?:lication)?|tool|software|interface|work ?spaces?|editor|tracker|planner|calculator|simulator|dashboard|kanban|manager|playground|checkout|time ?sheet|workbench|creative coding|to[ -]?do|project (?:board|management)|task (?:board|list)|billable hours|track my|plan (?:my|the|our)|manag(?:e|ing) (?:my |the )?(?:tasks?|projects?))\b/.test(
    s,
  );
}
