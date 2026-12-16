import { start, insert } from "./catalog.ts";
import { styles, type Design, type Item, type Style } from "./design.ts";
import { sites } from "./examples.ts";
import { exampleCommand } from "./directions.ts";

export function fromExample(prompt: string) {
  if (!/^start with the /i.test(prompt)) return null;
  const lower = prompt.toLowerCase();
  const style = styles.find((key) => lower.startsWith(exampleCommand(key).toLowerCase()));
  if (!style) return null;
  const rest = prompt.slice(exampleCommand(style).length);
  if (/^[\p{L}\p{N}]/u.test(rest)) return null;
  const change = rest.replace(/^[\s,.:;?!–—-]+/, "").replace(/^(?:(?:and )?then|and|but) +/i, "");
  return { design: showcase(style), change };
}

export function showcase(style: Style) {
  const [name, image, text, ...sections] = sites[style];
  const page = start(name, style);
  if (sections.length >= 3) insert(page, "navbar");
  insert(page, "hero", { title: name, image, text });
  for (const kind of sections) insert(page, kind);
  insert(page, "footer", { title: name });
  setShopContent(page, style);
  if (style === "orbital" || style === "y2k") {
    const playlist = page.parts.find((part) => part.kind === "playlist")!;
    const candy = style === "y2k";
    playlist.title = candy ? "The pocket mix" : "On the dial";
    playlist.label = candy ? "Play mix" : "Tune in";
    playlist.items = candy
      ? [
          { title: "Dial Tone", tag: "Bubble house", image: "club" },
          { title: "Solar Crush", tag: "Disco edit", image: "mirrorball" },
          { title: "Butterfly Loop", tag: "Synth pop", image: "bloom" },
          { title: "See You Online", tag: "After hours", image: "dj" },
        ]
      : [
          { title: "Parking Lot FM", tag: "Campus tape", image: "broadcast" },
          { title: "Night Bus", tag: "Live session", image: "mixtape" },
          { title: "Soft Orbit", tag: "Ambient", image: "galaxy" },
          { title: "Long Distance", tag: "Studio cut", image: "soundroom" },
        ];
    const next = page.parts.find((part) => part.kind === (candy ? "scratch" : "poll"))!;
    next.label = candy ? "Mystery sticker" : "Vote";
    if (candy) {
      next.title = "Mystery sticker";
      next.text = "Backstage pass · 2000";
    }
  }
  const swatches = page.parts.find((part) => part.kind === "swatches");
  if (style === "desert" && swatches) {
    swatches.title = "Dune studies";
    swatches.items = [
      { title: "Ochre", meta: "#ce7137" },
      { title: "Dune", meta: "#edce98" },
      { title: "Madder", meta: "#993c33" },
      { title: "Clay", meta: "#b3604e" },
      { title: "Dusk", meta: "#593949" },
    ];
  }
  return page;
}

const drinks = [
  { title: "Flat white", tag: "Coffee", meta: "$4", image: "latte" },
  { title: "Espresso", tag: "Coffee", meta: "$3", image: "coffee" },
  { title: "Iced matcha", tag: "Tea", meta: "$5", image: "matcha" },
] satisfies Item[];
export function setShopContent(page: Design, base: Style) {
  const menu = page.parts.find((p) => p.kind === "menu");
  const products = page.parts.find((p) => p.kind === "products");
  if (base === "patisserie" && menu)
    menu.items = [
      { title: "Butter croissant", meta: "$3", tag: "Morning", image: "croissant" },
      { title: "Raspberry tart", meta: "$6", tag: "All day", image: "pastry" },
      { title: "Chocolate slice", meta: "$5", tag: "All day", image: "cake" },
    ];
  if ((base === "cafe" || base === "diner" || base === "crema") && menu) {
    menu.items = [
      ...drinks.map((drink) => ({ ...drink })),
      {
        title: base === "diner" ? "Vanilla shake" : "Lemonade",
        tag: "Cold",
        meta: "$5",
        image: base === "diner" ? "gelato" : "lemonade",
      },
    ];
  }
  if (base === "selvedge" && products) {
    products.title = "The rail";
    products.items = [
      { title: "Straight-leg jeans", meta: "76", image: "denim", tag: "Denim" },
      { title: "Boxy jacket", meta: "128", image: "jacket", tag: "Outerwear" },
      { title: "Canvas shoulder bag", meta: "42", image: "bag", tag: "Accessories" },
    ];
  }
  if (base === "sneakers" && products)
    products.items = [
      { title: "Track runner", meta: "80", image: "trainers", tag: "Shoes" },
      { title: "Leather jacket", meta: "96", image: "jacket", tag: "Outerwear" },
      { title: "Day bag", meta: "45", image: "bag", tag: "Accessories" },
    ];
  if (base === "bubble" && menu)
    menu.items = [
      { title: "Raspberry ripple", tag: "Scoops", meta: "$4", image: "gelato" },
      { title: "Iced matcha float", tag: "Floats", meta: "$6", image: "iced" },
      { title: "Chocolate sundae", tag: "Scoops", meta: "$5", image: "chocolate" },
    ];
}
