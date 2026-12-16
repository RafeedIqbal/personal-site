import { type ImageId } from "./images.ts";
import type { Design, Part } from "./design.ts";

// Manual framing belongs to this photograph. A replacement, including a
// prompt-driven one, gets the new photograph's own focal point.
export function setPartImage(part: Part, id?: ImageId) {
  if (part.image === id) return;
  delete part.settings.focalX;
  delete part.settings.focalY;
  if (id) part.image = id;
  else delete part.image;
}

export const imageLabel = (image: ImageId) => image[0].toUpperCase() + image.slice(1);
type Place = {
  id: string;
  label: string;
  part?: Part;
  group?: boolean;
  prompt: (image: ImageId) => string;
};

// Both the picker and the direct command parser use the same section numbers.
// This keeps two galleries distinguishable even if they have the same title.
export function imagePlaces(design: Design | null): Place[] {
  const places: Place[] = [];
  const counts = new Map<string, number>();
  for (const part of design?.parts ?? []) {
    const { kind, title, id } = part;
    const group = [
      "gallery",
      "filmstrip",
      "polaroids",
      "collage",
      "slices",
      "lightbox",
      "flipbook",
      "exhibit",
      "photobooth",
    ].includes(kind);
    if (
      !group &&
      ![
        "hero",
        "article",
        "image",
        "postcard",
        "loupe",
        "darkroom",
        "panhead",
        "matting",
        "duotone",
        "cropper",
        "triptych",
        "iris",
        "photopuzzle",
        "colorprint",
        "textmask",
        "byline",
        "auctions",
      ].includes(kind)
    )
      continue;
    const n = (counts.get(kind) ?? 0) + 1;
    counts.set(kind, n);
    if (group && part.items.length >= 32) continue;
    const dest = kind === "hero" ? "the hero" : kind + " " + n;
    places.push({
      id,
      part,
      group,
      label: kind === "hero" ? "Hero image" : (group ? "Add to " : "Replace in ") + dest + " · " + title,
      prompt: (image) =>
        group
          ? "Add the " + imageLabel(image) + " image to " + dest
          : "Use the " + imageLabel(image) + " image for " + dest,
    });
  }
  if ((design?.parts.length ?? 0) < 32)
    places.push({
      id: "new",
      label: "New image section",
      prompt: (image) => "Add the " + imageLabel(image) + " image",
    });
  return places;
}
