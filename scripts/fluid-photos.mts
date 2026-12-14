// Same aspect ratios and subjects as the v1 sources. Keep image optimization
// out of the request path and preserve the JPEG URLs used by older builds.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { assetIds, images, rendition, photoWidths } from "../lib/fluid/images.ts";

for (const width of photoWidths) {
  await mkdir("public/fluid/v1/" + width, { recursive: true });
  let total = 0,
    count = 0;
  for (const id of assetIds) {
    const { src } = images[id];
    if (!src.endsWith(".jpg")) continue;
    const result = await sharp("public" + src)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: width === 240 ? 65 : width === 560 ? 76 : 80, effort: 5 })
      .toFile("public" + rendition(id, width));
    if (result.width !== Math.min(width, images[id].width)) throw Error("Check the intrinsic width of " + id);
    total += result.size;
    count++;
  }
  console.log(width + "w", count, "files", total, "bytes");
}
