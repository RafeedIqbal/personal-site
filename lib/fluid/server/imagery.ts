import type { Design, Part } from "../design.ts";
import { assetIds, images, type ImageId } from "../images.ts";
import { setPartImage } from "../pictures.ts";
import { seedFor } from "../palettes.ts";
import { settingImages, subjectImages } from "../subjects.ts";

// Extract the subject from a brief even if it doesn't match an industry.
// Common layout words carry little information about the desired photo.
const genericWords = new Set(
  "the and with for from site portfolio photography photographer experimental gallery exhibition landscape composition make create build add page website using like should style design image images photos photo background theme include features include about one short show look this header form stack above below letter text color colours colors left right black white white dark light blue green cream forest pink red style warm cool bright header hero light one large small clean title headline name navigation navbar sidebar bar club listed list calendar section ride page palette design open text include built upcoming sticky bottom top field table responsive editable real screen working leave".split(
    " ",
  ),
);
function subjectWords(value: string) {
  return new Set(
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z]+/)
      .map((term) => (term.length > 4 ? term.replace(/(?<!s)s$/, "") : term))
      .filter((term) => term.length > 2 && !genericWords.has(term)),
  );
}
const vocabulary = assetIds.map((id) => ({
  id,
  tags: subjectWords(images[id].tags),
  alt: subjectWords(images[id].alt),
}));
export function relatedPictures(prompt: string) {
  const terms = subjectWords(prompt);
  const ranked = vocabulary.map(({ id, tags, alt }) => {
    let score = terms.has(id) ? 3 : 0;
    for (const term of terms) score += tags.has(term) ? 5 : alt.has(term) ? 2 : 0;
    return { id, score };
  });
  return ranked
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((r) => r.id);
}

// Retain older assets for saved designs. A detail, vertical portrait,
// record scan or watermarked storefront is seldom a good full-width lead.
const supporting = new Set<ImageId>([
  "print",
  "parking",
  "session",
  "computer",
  "pottery",
  "pen",
  "walkway",
  "trumpet",
  "bakery",
  "cream",
  "stamp",
  "bootscase",
  "shadow",
  "lychee",
  "runner",
  "cactus",
  "succulent",
  "blocks",
]);
// These wide establishing shots keep the subject legible at phone sizes.
// A matching category still outranks a photogenic but unrelated picture.
const establishing = new Set<ImageId>([
  "oakride",
  "pace",
  "cityride",
  "boulevard",
  "vinyl",
  "displaycase",
  "summitlight",
  "glacial",
  "wallclimb",
  "bookroom",
  "dancestudio",
  "pizzapie",
  "vineyard",
  "latte",
]);
const mixed = /\b(?:mixed media|collage|mix (?:art|photos)|montage)\b/i;
const typeOnly =
  /\b(?:no|without|omit|skip|hide) (?:any |a |all |the |stock )*(?:imagery|images?|pictures?|photos?|photography|art)|\b(?:typographic only|text[ -]only|type[ -]only)\b/i;
const graphical = /\b(?:illustrat\w*|abstract|graphics?|illustrated|pixel art|vector art|no photos)\b/i;
const photographic = /\b(?:photography|photographs?|photos?|pictures?|portraits?|photorealistic)\b/i;
const art: ImageId[] = [
  "vinyl",
  "nightwave",
  "saturn",
  "disc",
  "pulse",
  "waves",
  "rays",
  "bloom",
  "tape",
  "arches",
  "strata",
  "form",
];
function illustrated(id: ImageId) {
  return id === "disc" || id === "nightwave" || images[id].src.endsWith(".svg");
}
function explicit(id: ImageId, prompt: string) {
  return new RegExp(
    "(?:photo|picture|image|cover|asset|id|library) (?:of |called |named |with |is |a |the )*['“\\u0022]?" +
      id +
      "\\b|\\b" +
      id +
      " (?:photo|image|picture|illustration)\\b",
    "i",
  ).test(prompt);
}

export function artDirect(design: Design, hero: Part, prompt: string) {
  const topics = subjectImages(prompt);
  const relevant = topics.length ? topics : relatedPictures(prompt);
  const wantArt = graphical.test(prompt) && !photographic.test(prompt);
  const wantPhoto = photographic.test(prompt) && !graphical.test(prompt);
  const strictPhotos = /\b(?:only|all) (?:photographs?|photos?)\b/i.test(prompt);
  const used = new Set<ImageId>();
  const locked = (id: ImageId | undefined) => !!id && explicit(id, prompt);
  const candidates = relevant.filter((id) => id !== "bakery" && !illustrated(id));
  // Keep catalog records intact when a cover and a later card use
  // the same asset. Move the cover to a close alternative first. Never
  // shift the whole gallery's pictures away from their captions.
  const assigned = new Set(
    design.parts.flatMap((p) => [
      ...(p !== hero && p.image ? [p.image] : []),
      ...p.items.flatMap((r) => (r.image ? [r.image] : [])),
    ]),
  );
  const cover = hero.image;
  const context = settingImages(prompt);
  const covers = candidates
    .map((id, i) => {
      const { width, height } = images[id];
      // Prefer a subject-matched, crop-safe establishing shot. Keep the
      // planner's choice between comparable alternatives.
      const score =
        Math.max(0, 8 - i * 1.8) +
        (context.includes(id) ? 6 : 0) +
        (establishing.has(id) ? 1.8 : 0) +
        (id === "oakride" && context[0] === id ? 6 : 0) +
        (id === cover ? 4 : 0) -
        (assigned.has(id) ? 6 : 0) +
        (width >= height ? 2 : -1) +
        Math.min(width / 900, 1) -
        (supporting.has(id) ? 7 : 0) +
        (seedFor(prompt + id) % 200) / 100;
      return { id, score };
    })
    .sort((a, b) => b.score - a.score);
  // Subject collections have several equally valid leads. Prefer an
  // unused image from that collection before repeating a product or a
  // captioned gallery entry. Loose keyword matches are less reliable.
  const first = covers[0]?.id;
  const alternative =
    first && assigned.has(first) && topics.length > 2
      ? covers.find(({ id }) => !assigned.has(id) && !supporting.has(id))
      : undefined;
  const heroPick = alternative?.id ?? first;
  if (!locked(cover)) {
    if (typeOnly.test(prompt) && !wantArt) setPartImage(hero);
    else if (wantArt && (!cover || !illustrated(cover))) {
      setPartImage(
        hero,
        /\b(?:90.?s|retro|pixel|nineties)\b/i.test(prompt)
          ? "nightwave"
          : design.theme.style === "y2k"
            ? "disc"
            : art[seedFor(prompt) % art.length],
      );
    } else if (
      heroPick &&
      (topics.length > 0 || !cover || cover === "bakery" || supporting.has(cover)) &&
      !(
        cover &&
        illustrated(cover) &&
        !wantPhoto &&
        (!topics.length || ["y2k", "orbital", "arcade", "vapor"].includes(design.theme.style))
      )
    )
      setPartImage(hero, heroPick);
    else if (cover === "bakery") setPartImage(hero, "displaycase");
  }
  if (hero.image) used.add(hero.image);
  for (const part of design.parts) {
    if (part === hero) continue;
    if (
      part.kind === "team" &&
      !/\b(?:headshots?|portraits?|profile (?:pictures?|photos?)|team (?:photos?|images?))\b/i.test(prompt)
    ) {
      for (const r of part.items) delete r.image;
      continue;
    }
    if (part.image) used.add(part.image);
    const grid = [
      "products",
      "gallery",
      "cards",
      "polaroids",
      "lookbook",
      "playlist",
      "filmstrip",
      "collage",
    ].includes(part.kind);
    if (!grid) continue;
    const shown = part.items.flatMap((r) => (r.image ? [r.image] : []));
    if (!shown.length) continue;
    const artGrid =
      !wantPhoto && !strictPhotos && (wantArt || shown.filter(illustrated).length > shown.length / 2);
    const pool = artGrid ? art : candidates;
    for (const row of part.items) {
      const image = row.image;
      if (!image || locked(image)) continue;
      const mismatch =
        !mixed.test(prompt) &&
        (artGrid !== illustrated(image) ||
          (["gallery", "polaroids", "lookbook"].includes(part.kind) &&
            topics.length > 2 &&
            !topics.includes(image) &&
            !artGrid));
      const match = relatedPictures([row.title, row.text, row.tag].join(" "));
      // Products may also appear in checkout. Preserve their identity.
      // A photo repeated from the cover is preferable to the wrong animal.
      const tied = part.kind === "products" || match.includes(image);
      if (image === "bakery" || (!tied && (used.has(image) || mismatch))) {
        const next = [...match.filter((id) => pool.includes(id)), ...pool].find(
          (id) => !used.has(id) && !assigned.has(id),
        );
        if (next) row.image = next;
        else if (image === "bakery") row.image = "breadshop";
      }
      if (row.image) used.add(row.image);
    }
  }
}
