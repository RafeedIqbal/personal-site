import type { Page } from "@playwright/test";

// Changing a viewport or making an offscreen picture eager can select a new
// srcset candidate while decode() is running. Wait for the new source and
// check it explicitly. Never discard a failed decode or a broken picture.
export async function waitForCanvasMedia(page: Page, fixture: string) {
  await page.evaluate(async (name) => {
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const images = () => Array.from(document.querySelectorAll<HTMLImageElement>(".fd-page img"));
    // Cropping, color separation, and other photo tools render the source
    // with CSS or SVG. They may have no HTML image element at all.
    const extraSources = () => {
      const urls = new Set<string>();
      for (const el of document.querySelectorAll<SVGImageElement>(".fd-page svg image")) {
        if (el.href.baseVal) urls.add(el.href.baseVal);
      }
      for (const el of document.querySelectorAll<HTMLElement>('.fd-page [style*="url("]')) {
        // Repeated hero crops use the full-size --still source. The <img>
        // in the first tile may decode a different, smaller srcset candidate.
        for (const image of [el.style.backgroundImage, el.style.getPropertyValue("--still")]) {
          for (const source of image.matchAll(/url\(["']?([^"')]+)["']?\)/g)) urls.add(source[1]);
        }
      }
      return [...urls];
    };
    const load = async (source: string) => {
      const url = new URL(source, document.baseURI);
      if (url.origin !== location.origin || !url.pathname.startsWith("/fluid/"))
        throw new Error("Unexpected preview asset in " + name);
      const img = new Image();
      img.src = url.href;
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw new Error("Empty image " + url.pathname);
    };
    let failed: string[] = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      const pictures = images();
      for (const image of pictures) if (image.loading !== "eager") image.loading = "eager";
      await frame();
      await document.fonts.ready;
      const sources = pictures.map((image) => image.currentSrc);
      const extra = extraSources();
      const decoded = await Promise.allSettled([
        ...pictures.map((image) => image.decode()),
        ...extra.map(load),
      ]);
      await frame();
      const current = images();
      failed = current.flatMap((image, i) => {
        const result = decoded[i];
        if (
          result?.status === "fulfilled" &&
          image === pictures[i] &&
          image.currentSrc === sources[i] &&
          image.complete &&
          image.naturalWidth &&
          image.naturalHeight
        )
          return [];
        const why = result?.status === "rejected" ? String(result.reason) : "unstable or broken source";
        return [(image.currentSrc || image.src) + " (" + why + ")"];
      });
      for (const [i, url] of extra.entries()) {
        const result = decoded[pictures.length + i];
        if (result.status === "rejected") failed.push(url + " (" + String(result.reason) + ")");
      }
      if (pictures.length !== current.length || JSON.stringify(extraSources()) !== JSON.stringify(extra))
        failed.push("The fixture changed during capture");
      if (!failed.length) return;
    }
    throw new Error(name + " at " + innerWidth + "px: " + failed.join(", "));
  }, fixture);
}
