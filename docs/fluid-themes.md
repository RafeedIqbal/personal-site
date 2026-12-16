# Fluid theme audit

Each direction has a reference, a complete specimen and five color studies. The references describe influences on hierarchy, typography, imagery and spacing. Fluid uses its own code, content and locally licensed imagery. The links do not imply endorsement or a reproduction of the referenced page.

## Applying a direction to new content

The sample for each theme stays fixed. On a new photo-led site, [the composition pass](../lib/fluid/server/website.ts) uses image orientation, focal point and intent to select the opening. A panoramic group photograph gets room for faces. A portrait can sit beside a column of text. A decorative crop or patterned background remains available on request. The 90s, Y2K, collage, pixel and other deliberately graphic briefs keep their motifs. This draws on [responsive art direction](https://web.dev/learn/images/prescriptive/) and the relationship between group photography and ride details on [Rapha’s cycling pages](https://www.rapha.cc/us/en/ride-with-us). See the [untimed cycling example](http://localhost:3000/fluid/demo/club).

Relay also has eight workspace styles. They change typography, density, sidebar placement, surface treatment and colors using the same components and records. They do not increase the theme count. References for the CRM include [pipeline views in folk](https://help.folk.app/en/articles/6044821-create-custom-pipeline-views), [reporting in Attio](https://attio.com/platform/reporting), [Pipedrive’s forecast](https://support.pipedrive.com/en/article/the-forecast-view-revenue-projection), [Octax dashboard](https://dribbble.com/shots/27618130-Octax-CRM-Sales-Dashboard-Analytics), [a sales pipeline concept](https://dribbble.com/shots/26250870-Sales-Pipeline-Dashboard-Modern-CRM-UI) and [v0’s dashboard gallery](https://v0.app/templates/dashboards).

## How to read the audit

The base is what Explore and the matching gallery command open. A fresh request can draw from five combinations of paper, ink and accent. Each is stored by value to preserve snapshots. The last column gives the lowest text contrast measured across those five pairs. Surface colors and buttons are checked separately when the section renders.

The visual pass covers phone and wide screenshots of all 200 specimens. A second pass checked photographic relevance, framing, heading fit, interactions and consistency between adjacent sections. The responsive harness also mounts each standalone layout and variant. These checks cover the supplied data and examples. They cannot exhaust every visitor edit or device.

The 1990s direction uses a framed pixel landscape, bright link accents and an interactive radio. Y2K draws on translucent shells, a reflective disc and a CD player. The print, writing and media families now use separate images for physical type, proofing, film, pencils and desk work. The full [asset register](fluid-assets.md) includes the source records.

| Direction | Study | Opening | Type pair | Visual reference | Lowest ink ratio |
|---|---|---|---|---|---:|
| Studio (`studio`) | Form & Field | split | grotesk / sans | [Linear](https://linear.app/) | 12.89:1 |
| Orbital (`orbital`) | Planet Nova | split | serif / mono | [Web Design Museum · 1990s](https://www.webdesignmuseum.org/exhibitions/web-design-in-the-90s) | 14.21:1 |
| Coast (`coast`) | Between tides | stack | serif / sans | [Patagonia](https://www.patagonia.com/) | 9.81:1 |
| Index (`index`) | Mesa Office | stack | grotesk / sans | [John Pawson](https://www.johnpawson.com/) | 13.83:1 |
| Xerox (`xerox`) | Night Press | split | heavy / mono | [Bay Area punk flyers · Letterform Archive](https://letterformarchive.org/news/punk-flyers-of-san-francisco/) | 6.13:1 |
| Poster (`poster`) | Sun Sound | poster | heavy / grotesk | [Coachella](https://www.coachella.com/) | 6.33:1 |
| Journal (`journal`) | The Margin | split | serif / classic | [The Paris Review](https://www.theparisreview.org/) | 12.32:1 |
| Kitchen (`kitchen`) | The Recipe Box | banner | hand / sans | [Smitten Kitchen](https://smittenkitchen.com/) | 11.00:1 |
| Signal (`signal`) | Signal Lab | split | grotesk / sans | [Observable Plot](https://observablehq.com/plot/) | 12.00:1 |
| Night (`night`) | After Hours | split | grotesk / sans | [NTS Radio](https://www.nts.live/) | 10.22:1 |
| Garden (`garden`) | The Seed Room | split | serif / sans | [Royal Botanic Gardens, Kew](https://www.kew.org/) | 10.22:1 |
| Candy (`candy`) | Sugar Club | porthole | heavy / sans | [It’s Nice That](https://www.itsnicethat.com/) | 10.53:1 |
| Swiss grid (`swiss`) | Edition 26 | spine | condensed / grotesk | [The Swiss Grid · Poster House](https://posterhouse.org/exhibition/the-swiss-grid/) | 11.31:1 |
| Bauhaus (`bauhaus`) | Shape Studies | splitband | outfit / sans | [Bauhaus Dessau](https://bauhaus-dessau.de/en/) | 10.91:1 |
| Brutal print (`brutal`) | Object Club | ticket | wide / grotesk | [Brutalist Websites](https://brutalistwebsites.com/) | 5.95:1 |
| Memphis (`memphis`) | Paper Party | badge | rounded / outfit | [Memphis Milano](https://memphis.it/) | 7.78:1 |
| Pop art (`pop`) | Splash! | stamp | block / grotesk | [The Warhol](https://www.warhol.org/) | 4.82:1 |
| Constructivist (`construct`) | Design Works | monument | tall / plex | [Stenberg Brothers · MoMA](https://www.moma.org/interactives/exhibitions/1997/sternbergbrothers/) | 9.35:1 |
| Sunday gazette (`gazette`) | The Sunday Post | editorial | editorial / book | [The Guardian](https://www.theguardian.com/international) | 11.09:1 |
| Atelier (`luxe`) | Maison Rose | diptych | fine / sans | [Jil Sander](https://www.jilsander.com/) | 10.96:1 |
| Sumi ink (`ink`) | Clay & Form | spine | fine / classic | [MUJI](https://www.muji.com/) | 10.78:1 |
| Clothbound (`library`) | Bound Volumes | frame | book / classic | [The Paris Review](https://www.theparisreview.org/) | 12.14:1 |
| Marginalia (`margins`) | Dear June | print | hand / book | [Stripe Press](https://press.stripe.com/) | 11.99:1 |
| Museum (`museum`) | Gallery East | reverse | grotesk / plex | [MoMA](https://www.moma.org/) | 13.43:1 |
| Phosphor (`terminal`) | Night Shift | console | pixel / plex | [Warp](https://www.warp.dev/) | 12.64:1 |
| Blueprint (`blueprint`) | Structure Lab | frame | condensed / plex | [NASA Graphics Standards Manual](https://standardsmanual.com/products/nasa-graphics-standards-manual) | 10.88:1 |
| Cyberpunk (`cyber`) | Neon Control | window | wide / plex | [Webamp](https://webamp.org/) | 13.61:1 |
| Cloud glass (`cloud`) | Daylight | float | outfit / sans | [Linear](https://linear.app/) | 12.61:1 |
| Wireframe (`wire`) | Wire Studio | window | plex / sans | [NASA Graphics Standards Manual](https://standardsmanual.com/products/nasa-graphics-standards-manual) | 11.47:1 |
| Control room (`slate`) | Data Room | splitband | grotesk / plex | [Linear](https://linear.app/) | 12.92:1 |
| Vaporwave (`vapor`) | Afterglow | window | rounded / mono | [Webamp](https://webamp.org/) | 13.26:1 |
| Pixel arcade (`arcade`) | Pixel Quest | badge | bitmap / pixel | [PICO-8](https://www.lexaloffle.com/pico-8.php) | 12.77:1 |
| Y2K (`y2k`) | Club 2000 | circle | wide / grotesk | [Y2K · Web Design Museum](https://www.webdesignmuseum.org/exhibitions/y2k-aesthetic-in-web-design) | 11.04:1 |
| Disco (`disco`) | Club Solar | vinyl | rounded / outfit | [Blue Note Records](https://www.bluenote.com/) | 11.91:1 |
| Underground (`basement`) | Live Room | ticket | tall / plex | [NTS Radio](https://www.nts.live/) | 10.31:1 |
| Blue note (`jazz`) | The Blue Hour | vinyl | editorial / grotesk | [Blue Note Records](https://www.bluenote.com/) | 11.93:1 |
| Cherry diner (`diner`) | Cherry Creek | badge | script / outfit | [Shake Shack](https://shakeshack.com/) | 11.20:1 |
| Coffee house (`cafe`) | Single Origin | arch | editorial / outfit | [Blue Bottle Coffee](https://bluebottlecoffee.com/) | 11.24:1 |
| Patisserie (`patisserie`) | Sucre | stamp | rounded / book | [Milk Bar](https://milkbarstore.com/) | 10.73:1 |
| Bistro (`bistro`) | Table for Two | editorial | fine / sans | [Dishoom](https://www.dishoom.com/) | 11.56:1 |
| Market day (`market`) | Market Day | ticket | heavy / outfit | [Borough Market](https://boroughmarket.org.uk/) | 11.02:1 |
| Matcha (`matcha`) | Green Room | circle | book / outfit | [Ippodo Tea](https://ippodotea.com/) | 10.21:1 |
| Alpine (`alpine`) | Above the Pines | panorama | condensed / sans | [Patagonia](https://www.patagonia.com/) | 9.66:1 |
| Field guide (`safari`) | Field Notes | print | book / plex | [National Geographic](https://www.nationalgeographic.com/) | 10.15:1 |
| Maritime (`marine`) | Blue Horizon | panorama | fine / grotesk | [Yachting World](https://www.yachtingworld.com/) | 8.21:1 |
| Riviera (`resort`) | Casa Rosa | arch | editorial / outfit | [Aman](https://www.aman.com/) | 7.99:1 |
| Desert sun (`desert`) | Sundown | circle | rounded / book | [National Geographic](https://www.nationalgeographic.com/) | 9.89:1 |
| Glacier (`glacier`) | North Pass | panorama | wide / sans | [Patagonia](https://www.patagonia.com/) | 9.68:1 |
| Rosewater (`petal`) | Alice & Hana | wrap | fine / book | [Papier](https://www.papier.com/) | 10.23:1 |
| Moss (`moss`) | Fern House | diptych | fine / sans | [Royal Botanic Gardens, Kew](https://www.kew.org/) | 10.25:1 |
| Linen (`spa`) | Slow Rituals | inset | book / outfit | [Headspace](https://www.headspace.com/) | 10.13:1 |
| Art deco (`gold`) | The Grand | frame | fine / outfit | [Claridge’s](https://www.claridges.co.uk/) | 12.08:1 |
| Noir (`noir`) | After Dark | panorama | tall / classic | [The Criterion Collection](https://www.criterion.com/) | 12.44:1 |
| Lavender haze (`lavender`) | Soft Hours | crescent | editorial / outfit | [Headspace](https://www.headspace.com/) | 10.53:1 |
| Pit lane (`race`) | Pit Lane | splitband | tall / grotesk | [Formula 1](https://www.formula1.com/) | 8.99:1 |
| Varsity (`varsity`) | Home Game | badge | block / sans | [Michigan Athletics](https://mgoblue.com/) | 9.54:1 |
| Court (`court`) | Club Court | frame | wide / outfit | [Wimbledon](https://www.wimbledon.com/) | 9.00:1 |
| Streetwear (`sneakers`) | Street Issue | monument | heavy / grotesk | [Nike](https://www.nike.com/) | 10.23:1 |
| Cinema (`cinema`) | Matinee | cover | condensed / book | [The Criterion Collection](https://www.criterion.com/) | 12.19:1 |
| White cube (`gallery`) | Open Edition | editorial | outfit / sans | [MoMA](https://www.moma.org/) | 13.82:1 |
| Playroom (`toy`) | Play Lab | splitter | block / outfit | [LEGO](https://www.lego.com/) | 10.04:1 |
| Indie comic (`comic`) | POW! | window | block / hand | [LEGO](https://www.lego.com/) | 10.39:1 |
| Observatory (`space`) | Deep Sky | circle | wide / sans | [NASA Science](https://science.nasa.gov/) | 12.73:1 |
| Aurora (`aurora`) | North Light | float | outfit / sans | [Apple](https://www.apple.com/) | 12.69:1 |
| Solar (`sunset`) | Golden Hour | reverse | rounded / grotesk | [Kinfolk](https://www.kinfolk.com/) | 9.37:1 |
| Bubblegum (`bubble`) | Pop Shop | badge | script / outfit | [It’s Nice That](https://www.itsnicethat.com/) | 10.19:1 |
| Lantern Works (`lantern`) | Night Market | dashboard | sora / sans | [Linear](https://linear.app/) | 12.91:1 |
| Pin Up (`critique`) | Open Crit | fieldnotes | syne / grotesk | [Bay Area punk flyers · Letterform Archive](https://letterformarchive.org/news/punk-flyers-of-san-francisco/) | 6.14:1 |
| Cut Paper (`boxing`) | First Things | steps | heavy / sans | [Brutalist Websites](https://brutalistwebsites.com/) | 6.09:1 |
| Pottery Week (`ceramic`) | Wheel & Kiln | pavilion | bodoni / alegreya | [Kinfolk](https://www.kinfolk.com/) | 9.72:1 |
| Plum Ledger (`papeterie`) | An Artist’s Day | folio | news / sans | [Papier](https://www.papier.com/) | 10.52:1 |
| Work Order (`ledger`) | Day Rate | cardfile | plex / sans | [Stripe](https://stripe.com/) | 11.56:1 |
| Relay Room (`sync`) | Meet in Orbit | orbits | wide / outfit | [Notion Calendar](https://www.notion.com/product/calendar) | 11.49:1 |
| Meridian (`meridian`) | Same Hour | porthole | tech / plex | [Braun](https://www.braun.com/) | 11.27:1 |
| Yearbook (`almanac`) | Days Apart | tickets | tall / system | [TIME magazine](https://time.com/) | 11.73:1 |
| Tempo Track (`training`) | Fast & Slow | shards | stencil / grotesk | [Nike](https://www.nike.com/) | 9.99:1 |
| Still Minute (`pause`) | One Minute More | hourmark | fine / book | [Headspace](https://www.headspace.com/) | 10.32:1 |
| Counterfoil (`gate`) | Door Crew | ticket | chunk / sans | [Royal Albert Hall](https://www.royalalberthall.com/) | 10.10:1 |
| Seedling (`seasons`) | A Season of Making | blossom | soft / alegreya | [Royal Botanic Gardens, Kew](https://www.kew.org/) | 10.34:1 |
| Archive Box (`archive`) | Box 47 | cardfile | elite / system | [Library of Congress](https://www.loc.gov/) | 10.47:1 |
| Launch Pad (`launchpad`) | Pocket Studio | handset | sora / grotesk | [Warp](https://www.warp.dev/) | 11.97:1 |
| Hot Key (`keystroke`) | Key Club | console | mono / plex | [Warp](https://www.warp.dev/) | 12.83:1 |
| Map Room (`legend`) | City Guide | monitor | condensed / sans | [NASA Graphics Standards Manual](https://standardsmanual.com/products/nasa-graphics-standards-manual) | 11.17:1 |
| Library Card (`registry`) | The City Files | catalogue | book / classic | [Library of Congress](https://www.loc.gov/) | 10.84:1 |
| Outline (`outline`) | Building Notes | contents | syne / news | [GOV.UK Design System](https://design-system.service.gov.uk/) | 12.69:1 |
| Spotlight Desk (`finder`) | Night Index | loupe | grotesk / sora | [Apple](https://www.apple.com/) | 12.79:1 |
| Show Windows (`panelside`) | Studio Commons | lattice | outfit / system | [Linear](https://linear.app/) | 12.69:1 |
| Draft Table (`drafts`) | Working Files | browser | tech / mono | [NASA Graphics Standards Manual](https://standardsmanual.com/products/nasa-graphics-standards-manual) | 11.32:1 |
| Sticker Book (`interests`) | People Who Make | orbits | swash / outfit | [It’s Nice That](https://www.itsnicethat.com/) | 10.33:1 |
| Inbox Zero (`inbox`) | The Morning Desk | inset | sans / system | [Linear](https://linear.app/) | 12.90:1 |
| Silver Halide (`silver`) | Close Looking | loupe | plex / sans | [Magnum Photos](https://www.magnumphotos.com/) | 13.91:1 |
| Safelight (`safelight`) | Under Red Light | cinemascope | tall / mono | [The Criterion Collection](https://www.criterion.com/) | 12.45:1 |
| White Frames (`segments`) | Notes in Blue | panels | bodoni / sans | [Magnum Photos](https://www.magnumphotos.com/) | 13.98:1 |
| Wide Angle (`ridgeline`) | On the Divide | horizon | condensed / book | [Patagonia](https://www.patagonia.com/) | 9.83:1 |
| Contact Sheet (`editing`) | Frame by Frame | film | grotesk / plex | [Magnum Photos](https://www.magnumphotos.com/) | 13.79:1 |
| Plaster (`plaster`) | The Quiet Wall | wraparound | fine / sans | [John Pawson](https://www.johnpawson.com/) | 13.43:1 |
| Ink Trap (`overprint`) | Two Inks | prism | chunk / grotesk | [The Warhol](https://www.warhol.org/) | 6.54:1 |
| Super Eight (`spool`) | Coastal Reel | film | elite / alegreya | [Adobe Lightroom](https://www.adobe.com/products/photoshop-lightroom.html) | 9.84:1 |
| Salon Wall (`installation`) | Small Works | vault | editorial / sans | [John Pawson](https://www.johnpawson.com/) | 13.31:1 |
| Aperture (`aperture`) | In the Frame | radar | tech / system | [MoMA](https://www.moma.org/) | 13.63:1 |
| Keepsake (`keepsake`) | A Day Away | postage | hand / sans | [Kinfolk](https://www.kinfolk.com/) | 9.72:1 |
| Screen Fold (`trifold`) | Three Views | columns | news / book | [MoMA](https://www.moma.org/) | 13.75:1 |
| Keyhole (`shutter`) | Past the Treeline | crescent | syne / outfit | [Magnum Photos](https://www.magnumphotos.com/) | 13.74:1 |
| Ghost Print (`layers`) | Light Leaks | shards | bodoni / grotesk | [Adobe Lightroom](https://www.adobe.com/products/photoshop-lightroom.html) | 10.06:1 |
| Carbon Copy (`carbon`) | First Draft | dispatch | elite / plex | [Library of Congress](https://www.loc.gov/) | 11.04:1 |
| Vibration (`vibration`) | In Motion | matrix | wide / sans | [Memphis Milano](https://memphis.it/) | 8.48:1 |
| Sea Letters (`shoreline`) | Drift | letterform | heavy / news | [Fonts In Use](https://fontsinuse.com/) | 9.54:1 |
| Intercept (`cipher`) | Signal Lost | radar | pixel / mono | [Teenage Engineering](https://teenage.engineering/) | 13.29:1 |
| Letter Seal (`seal`) | Eastside Press | stamp | ornate / classic | [Papier](https://www.papier.com/) | 10.38:1 |
| Concourse (`wayboard`) | Last Call | rails | condensed / plex | [Transport for London](https://tfl.gov.uk/) | 10.96:1 |
| Signet (`signet`) | Mira Lane | obelisk | bodoni / book | [Jil Sander](https://www.jilsander.com/) | 10.90:1 |
| Glyph Lab (`glyph`) | Type Case | catalogue | syne / mono | [The Swiss Grid · Poster House](https://posterhouse.org/exhibition/the-swiss-grid/) | 10.35:1 |
| Magnet Poems (`magnet`) | Found Lines | cutline | news / system | [Bay Area punk flyers · Letterform Archive](https://letterformarchive.org/news/punk-flyers-of-san-francisco/) | 5.50:1 |
| Slide Show (`slide`) | A Place To | slideshow | soft / sans | [Apple](https://www.apple.com/) | 12.29:1 |
| Gilt Edges (`codex`) | Letters at Sea | folio | fine / news | [Getty manuscripts](https://www.getty.edu/museum/manuscripts/) | 12.01:1 |
| Red Shift (`stereo`) | Double Vision | splitter | block / outfit | [NTS Radio](https://www.nts.live/) | 10.25:1 |
| Hot Metal (`foundry`) | Sorts & Spacing | billboard | tall / grotesk | [The Swiss Grid · Poster House](https://posterhouse.org/exhibition/the-swiss-grid/) | 10.90:1 |
| Word Time (`words`) | Time in Words | lattice | mono / sans | [Braun](https://www.braun.com/) | 11.40:1 |
| Raffia (`raffia`) | Saved for Sunday | concertina | news / outfit | [MUJI](https://www.muji.com/) | 10.45:1 |
| Selvedge (`selvedge`) | Cut to Fit | diptych | condensed / sans | [Levi’s](https://www.levi.com/) | 10.83:1 |
| Wrapped Set (`stacked`) | Editions in Pairs | cardfile | syne / sora | [HAY](https://www.hay.dk/) | 6.52:1 |
| Postal Route (`mailroom`) | From Here to You | film | plex / sans | [USPS stamps](https://www.stampsforever.com/) | 8.22:1 |
| Process Color (`separation`) | The Print Shelf | columns | wide / grotesk | [The Warhol](https://www.warhol.org/) | 6.55:1 |
| Heart Note (`valentine`) | Just Because | wrap | script / sans | [Papier](https://www.papier.com/) | 10.31:1 |
| Fair Price (`maker`) | What a Print Costs | steps | sans / plex | [MUJI](https://www.muji.com/) | 10.83:1 |
| Coffee Card (`crema`) | Another Cup | disc | swash / alegreya | [Blue Bottle Coffee](https://bluebottlecoffee.com/) | 11.21:1 |
| Inventory (`bins`) | On the Shelf | dashboard | tech / plex | [HAY](https://www.hay.dk/) | 4.65:1 |
| Saleroom (`gavel`) | Studio Auction | obelisk | bodoni / sans | [Sotheby’s](https://www.sothebys.com/) | 10.74:1 |
| Bike Lane (`cycle`) | Two Wheels | stair | stencil / system | [Formula 1](https://www.formula1.com/) | 10.25:1 |
| Open Session (`consult`) | Book a Session | handset | sora / sans | [Headspace](https://www.headspace.com/) | 10.93:1 |
| Daylight Rooms (`atelier`) | Rooms for Makers | window | fine / sans | [Jil Sander](https://www.jilsander.com/) | 10.55:1 |
| Paper Roll (`receipt`) | A Print to Go | tickets | mono / system | [Stripe](https://stripe.com/) | 11.63:1 |
| Crossing (`crossing`) | The Morning Boat | horizon | news / book | [The Paris Review](https://www.theparisreview.org/) | 12.16:1 |
| Red Pencil (`annotations`) | A Walk in Notes | spine | classic / news | [The Paris Review](https://www.theparisreview.org/) | 12.24:1 |
| Collected Voices (`voices`) | Letters from the Pier | cutline | serif / news | [The Paris Review](https://www.theparisreview.org/) | 11.91:1 |
| Reading Queue (`tabbed`) | Read It Later | contents | sora / book | [Stripe Press](https://press.stripe.com/) | 12.12:1 |
| Reference (`citation`) | Sources & Methods | mast | editorial / classic | [Library of Congress](https://www.loc.gov/) | 10.92:1 |
| Blackout (`blacked`) | A Poem in Hiding | billboard | heavy / elite | [Bay Area punk flyers · Letterform Archive](https://letterformarchive.org/news/punk-flyers-of-san-francisco/) | 5.96:1 |
| Listener (`pier`) | After the Last Boat | swoop | bodoni / sans | [Radiolab](https://radiolab.org/) | 10.00:1 |
| Daily Edition (`metropolis`) | The Local Dispatch | broadsheet | condensed / news | [The Guardian](https://www.theguardian.com/international) | 11.33:1 |
| Cliffhanger (`chapter`) | The Last Ferry | wrap | news / sans | [Stripe Press](https://press.stripe.com/) | 12.17:1 |
| Back Issues (`stacks`) | The Quarterlies | concertina | syne / classic | [Stripe Press](https://press.stripe.com/) | 12.15:1 |
| Byline (`columnist`) | Nia Lake | letterform | grotesk / news | [The Guardian](https://www.theguardian.com/international) | 10.79:1 |
| Spoken Page (`soundpage`) | Harbor Voices | player | editorial / plex | [NTS Radio](https://www.nts.live/) | 10.21:1 |
| Writing Room (`vellum`) | Before Breakfast | fieldnotes | book / news | [Papier](https://www.papier.com/) | 10.40:1 |
| Assembly (`floor`) | Open Floor | mast | syne / system | [GOV.UK Design System](https://design-system.service.gov.uk/) | 12.63:1 |
| Conversation (`thread`) | Talk of the Studio | orbits | soft / sora | [Discourse](https://www.discourse.org/) | 10.94:1 |
| Corkboard (`cork`) | On Our Block | collage | hand / system | [Miro](https://miro.com/) | 7.74:1 |
| Happy Tails (`shelter`) | The Foster Club | cardfile | chunk / outfit | [Battersea](https://www.battersea.org.uk/) | 7.97:1 |
| Pair Up (`mentors`) | Find a Maker | splitter | outfit / sora | [Discourse](https://www.discourse.org/) | 10.78:1 |
| Fairground (`fairground`) | The Makers Fair | tickets | chunk / sans | [Coachella](https://www.coachella.com/) | 6.56:1 |
| Class Register (`rollcall`) | Print Class | catalogue | tech / sans | [Miro](https://miro.com/) | 8.02:1 |
| Garden Party (`fete`) | A Table Outside | canopy | ornate / book | [Papier](https://www.papier.com/) | 10.46:1 |
| Bravo (`applause`) | Take a Bow | canopy | swash / outfit | [It’s Nice That](https://www.itsnicethat.com/) | 10.42:1 |
| Daily Round (`rounds`) | In the Studio | panels | sans / system | [Linear](https://linear.app/) | 12.92:1 |
| Workshop Kit (`workshop`) | Made Together | stair | wide / mono | [HAY](https://www.hay.dk/) | 6.32:1 |
| Referendum (`vote`) | Your Call | splitband | tall / grotesk | [GOV.UK Design System](https://design-system.service.gov.uk/) | 12.79:1 |
| Common Rules (`commons`) | The Studio Handbook | contents | news / sans | [GOV.UK Design System](https://design-system.service.gov.uk/) | 12.36:1 |
| Station Clock (`platform`) | North Quay | hourmark | tech / mono | [Transport for London](https://tfl.gov.uk/) | 11.11:1 |
| Green Line (`loopline`) | Across Town | swoop | sora / system | [Transport for London](https://tfl.gov.uk/) | 10.58:1 |
| Boarding Pass (`passage`) | Westbound | tickets | condensed / plex | [KLM boarding passes](https://www.klm.com/information/airport/boarding-pass) | 8.36:1 |
| Base Camp (`knapsack`) | Pack for the Ridge | fieldnotes | stencil / sans | [Patagonia](https://www.patagonia.com/) | 9.69:1 |
| Traverse (`summit`) | Up the Ridge | stair | tall / outfit | [Patagonia](https://www.patagonia.com/) | 9.72:1 |
| Sextant (`sextant`) | Headings | porthole | ornate / plex | [NOAA Nautical Charts](https://www.nauticalcharts.noaa.gov/) | 8.48:1 |
| Souvenir (`souvenir`) | Along the Coast | postage | script / book | [USPS stamps](https://www.stampsforever.com/) | 8.26:1 |
| Blue Tile (`azulejo`) | A Little Portuguese | lattice | bodoni / sans | [National Tile Museum](https://www.museusemonumentos.pt/en/museus-e-monumentos/museu-nacional-do-azulejo) | 8.34:1 |
| Open Road (`odometer`) | Miles of Coast | panorama | rounded / mono | [Formula 1](https://www.formula1.com/) | 9.94:1 |
| Veranda (`veranda`) | The Pool House | canopy | fine / sans | [Aman](https://www.aman.com/) | 8.20:1 |
| Air Mail (`airmail`) | Postcards Home | concertina | elite / sans | [USPS stamps](https://www.stampsforever.com/) | 8.44:1 |
| Lunation (`syzygy`) | Moon by Moon | crescent | fine / plex | [NASA Science](https://science.nasa.gov/) | 12.82:1 |
| Long Days (`sundial`) | From Dawn to Dusk | hourmark | editorial / outfit | [NASA Science](https://science.nasa.gov/) | 12.42:1 |
| Tide Lines (`harbor`) | An Imaginary Harbor | swoop | wide / sans | [NOAA Tides and Currents](https://tidesandcurrents.noaa.gov/) | 8.42:1 |
| Natural History (`flora`) | In the Garden | blossom | book / alegreya | [Royal Botanic Gardens, Kew](https://www.kew.org/) | 10.21:1 |
| Floor Plan (`blockswork`) | Studio Hours | splitter | syne / sans | [Datawrapper](https://www.datawrapper.de/) | 11.47:1 |
| City Counts (`squares`) | How We Arrive | matrix | sora / sans | [Observable Plot](https://observablehq.com/plot/) | 11.80:1 |
| Delta (`delta`) | This Week and Last | shards | outfit / plex | [Observable Plot](https://observablehq.com/plot/) | 11.58:1 |
| Switchboard (`switchback`) | On the Clock | matrix | tech / system | [Datawrapper](https://www.datawrapper.de/) | 11.77:1 |
| Threshold (`threshold`) | In the Queue | dispatch | plex / sans | [Observable Plot](https://observablehq.com/plot/) | 11.39:1 |
| Decibel (`decibel`) | Inside a Track | orbits | wide / sora | [NTS Radio](https://www.nts.live/) | 10.38:1 |
| Stylus (`stylus`) | The Listening Room | disc | swash / sans | [Blue Note Records](https://www.bluenote.com/) | 12.17:1 |
| Range Finder (`dispersion`) | The Gallery Week | loupe | mono / grotesk | [Observable Plot](https://observablehq.com/plot/) | 11.82:1 |
| Pulp (`pulp`) | Follow the Paper | steps | elite / sans | [Datawrapper](https://www.datawrapper.de/) | 11.22:1 |
| Rotary (`radial`) | A Week in Circles | radar | tech / mono | [Teenage Engineering](https://teenage.engineering/) | 13.38:1 |
| Peloton (`peloton`) | Across the Bridge | tunnel | condensed / sans | [Rapha](https://www.rapha.cc/) | 9.91:1 |
| Proof Sheet (`presscheck`) | Ready for Press | dashboard | rounded / plex | [Datawrapper](https://www.datawrapper.de/) | 11.52:1 |
| Release Notes (`release`) | Make an Issue | monitor | sora / mono | [Linear](https://linear.app/) | 12.92:1 |
| Glow Grid (`afterglow`) | Flip the Lights | monitor | bitmap / plex | [Webamp](https://webamp.org/) | 13.50:1 |
| Switch Maze (`arcadia`) | Way Through | tunnel | block / mono | [PICO-8](https://www.lexaloffle.com/pico-8.php) | 12.60:1 |
| Decoder (`decoder`) | The Code Room | dispatch | stencil / plex | [Library of Congress](https://www.loc.gov/) | 10.75:1 |
| Number Club (`graphite`) | Number Play | fieldnotes | hand / sans | [Guardian crosswords](https://www.theguardian.com/crosswords) | 11.08:1 |
| Letter Bag (`letterbag`) | Words by the Sea | wraparound | chunk / outfit | [LEGO](https://www.lego.com/) | 10.22:1 |
| Daisy Chain (`daisychain`) | Round and Round | orbits | rounded / sans | [Memphis Milano](https://memphis.it/) | 7.91:1 |
| False Start (`startingline`) | Ready When You Are | billboard | tall / mono | [Formula 1](https://www.formula1.com/) | 10.24:1 |
| Key Caps (`clatter`) | Typing Pool | browser | mono / sans | [Fonts In Use](https://fontsinuse.com/) | 9.65:1 |
| Echo Room (`sequenceroom`) | Follow the Beat | player | syne / outfit | [Webamp](https://webamp.org/) | 13.26:1 |
| Pixel Almanac (`dotmatrix`) | Bit by Bit | matrix | bitmap / plex | [PICO-8](https://www.lexaloffle.com/pico-8.php) | 12.12:1 |
| Balance Point (`equator`) | In Equilibrium | obelisk | syne / grotesk | [Bauhaus Dessau](https://bauhaus-dessau.de/en/) | 11.03:1 |
| Pipe Organ (`pipeworks`) | Patch Cables | rails | condensed / mono | [Teenage Engineering](https://teenage.engineering/) | 13.23:1 |
| Paper Planes (`folds`) | Shape Shifter | prism | heavy / sans | [Bauhaus Dessau](https://bauhaus-dessau.de/en/) | 10.06:1 |
| Music School (`scalehouse`) | Notes & Names | player | ornate / alegreya | [Ableton Learning Music](https://learningmusic.ableton.com/) | 11.18:1 |
