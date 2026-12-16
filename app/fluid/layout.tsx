import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource/space-mono/latin-700.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/archivo-black/latin-400.css";
import "@fontsource/vt323/latin-400.css";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/lora";
import "@fontsource-variable/outfit";
import "@fontsource-variable/unbounded";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/bungee/latin-400.css";
import "@fontsource/silkscreen/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/pacifico/latin-400.css";
import "@fontsource-variable/syne";
import "@fontsource-variable/newsreader";
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource/rowdies/latin-700.css";
import "@fontsource/yeseva-one/latin-400.css";
import "@fontsource-variable/bodoni-moda";
import "@fontsource/black-ops-one/latin-400.css";
import "@fontsource/shrikhand/latin-400.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/sora";
import "@fontsource/alegreya-sans/latin-400.css";
import "@fontsource/righteous/latin-400.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./editor.css";
import "./explore.css";
import "./canvas.css";
import "./covers.css";
import "./directions.css";
import "./elements.css";
import "./responsive.css";
import "./inspector.css";
import "./tools.css";
import "./catalog.css";
import "./compositions.css";
import "./editions.css";
import "./variants.css";
import "./finishing.css";
import "./surfaces.css";
import "./website.css";
import "./visual.css";
import "./report.css";
import "./stage.css";

export const viewport: Viewport = {
  themeColor: "#f8f9f8",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};
const title = "Fluid";
const description =
  "Try software that adapts as you work. Switch views and change the design with a prompt while keeping your progress.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  applicationName: title,
  alternates: { canonical: "/fluid" },
  keywords: [],
  openGraph: { title, description, url: "/fluid", type: "website", images: [] },
  twitter: { card: "summary", title, description, images: [] },
};
export default function FluidLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fluid-shell">
      <noscript>Enable JavaScript to build and open interactive designs in Fluid.</noscript>
      {children}
    </div>
  );
}
