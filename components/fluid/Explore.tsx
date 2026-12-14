import { useRef, useState } from "react";
import {
  ArrowUpLeft,
  ChartColumn,
  GalleryHorizontal,
  Image as Photo,
  Shapes,
  ShoppingBag,
  Users,
  Type,
  Wrench,
  Search,
  Layers,
  X,
} from "lucide-react";
import { kinds, single, styles, type Design, type Kind } from "@/lib/fluid/design";
import { elements, isExtra } from "@/lib/fluid/elements";
import { direction, heroLayouts, originalPalettes, styleNames } from "@/lib/fluid/directions";
import { palettes } from "@/lib/fluid/palettes";
import { addCommand, labelFor } from "@/lib/fluid/suggestions";
import { assetIds, images } from "@/lib/fluid/images";
import { imagePlaces, imageLabel } from "@/lib/fluid/pictures";
import { starters } from "@/lib/fluid/starters";
import { faces, visible } from "./theme";
import Dialog from "./Dialog";
import { Picture } from "./Collections";

const groups = {
  visual: [Photo, "Art & imagery"],
  shop: [ShoppingBag, "Shop & events"],
  people: [Users, "People & teams"],
  charts: [ChartColumn, "Data"],
  tools: [Wrench, "Tools"],
  play: [Shapes, "Interactive"],
  print: [Type, "Editorial"],
} as const;
const iconFor = (k: Kind) =>
  isExtra(k) ? groups[elements[k].group] : ([Layers, "Page essentials"] as const);

type Entry = { name: string; prompt: string; search?: string; preview: React.ReactNode; detail?: string };
type Category = "Ideas" | "Elements" | "Themes" | "Colors" | "Covers" | "Images";

function library(
  category: Category,
  design: Design | null,
  place: ReturnType<typeof imagePlaces>[number],
): Entry[] {
  switch (category) {
    case "Images":
      return assetIds.map((key) => {
        const { tags, alt, src } = images[key];
        const name = imageLabel(key);
        return {
          name,
          search: [tags, alt, src.endsWith("svg") ? "illustration artwork" : "photograph"].join(" "),
          prompt: place.prompt(key),
          preview: <Picture image={key} />,
          detail: alt,
        };
      });
    case "Ideas":
      return starters.map(([name, image, prompt]) => ({
        name,
        prompt,
        preview: <Picture image={image} />,
        detail: prompt,
      }));
    case "Elements":
      return kinds
        .filter((k) => !single.has(k) || !design?.parts.some((p) => p.kind === k))
        .map((k) => {
          const [Icon, group] = iconFor(k);
          const label = labelFor(k);
          return {
            name: label[0].toUpperCase() + label.slice(1),
            prompt: addCommand(k),
            detail: group,
            search: isExtra(k) ? elements[k].aliases.join(" ") : k,
            preview: <Icon size={19} aria-hidden />,
          };
        });
    case "Themes":
      return styles
        .filter((k) => k !== design?.theme.style)
        .map((k) => {
          const look = direction(k);
          const [paper, ink, accent, font] =
            look?.palette ?? originalPalettes[k as keyof typeof originalPalettes];
          const name = styleNames[k];
          const prompt = design
            ? "Use the " + name + " theme"
            : "Build a personal homepage using the " + name + " theme";
          return {
            name,
            prompt,
            search: k + " " + (look?.description ?? ""),
            preview: (
              <div
                className="fluid-theme-type"
                style={{ background: paper, color: visible(paper, ink), fontFamily: faces[font] }}
              >
                Aa
                <span style={{ background: accent }} />
              </div>
            ),
          };
        });
    case "Colors":
      return palettes
        .filter((p) => p.colors[0] !== design?.theme.background)
        .map((p) => ({
          name: p.label,
          prompt: "Use the " + p.label + " palette",
          search: p.colors.join(" "),
          preview: (
            <div className="fluid-theme-stripes">
              {p.colors.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
          ),
        }));
    case "Covers":
      return heroLayouts
        .filter((k) => k !== design?.parts.find((p) => p.kind === "hero")?.settings.variant)
        .map((k) => ({
          name: k === "splitband" ? "Split band" : k[0].toUpperCase() + k.slice(1),
          prompt: "Make the hero layout " + k,
          preview: (
            <div className="fluid-cover-glyph" data-cover={k}>
              <i />
              <b />
            </div>
          ),
        }));
  }
}

type Props = { design: Design | null; target: string; close: () => void; choose: (prompt: string) => void };
export default function Explore({ design, target, close, choose }: Props) {
  const [section, setSection] = useState<Category>(design ? "Elements" : "Ideas");
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const tabs: Category[] = design ? ["Elements", "Themes", "Colors"] : ["Ideas", "Elements", "Themes"];
  if (design?.parts.some((p) => p.kind === "hero")) tabs.push("Covers");
  const places = imagePlaces(design);
  if (places.length) tabs.push("Images");
  const [imageTarget, setImageTarget] = useState(target);
  const place = places.find((entry) => entry.id === imageTarget) ?? places[0];
  const entries = library(section, design, place);
  const found = entries.filter((entry) => {
    const text = [entry.name, entry.prompt, entry.search, entry.detail].join(" ").toLowerCase();
    return query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((word) => text.includes(word));
  });
  const id = "fluid-explore-results";
  return (
    <Dialog className="fluid-explore fluid-modal" name="Explore Fluid" onClose={close}>
      <h2>Explore Fluid</h2>
      <p>Pick a prompt, then make it your own before sending.</p>
      <div className="fluid-explore-tabs" role="group" aria-label="Browse by category">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={section === tab}
            aria-controls={id}
            onClick={() => {
              setSection(tab);
              setQuery("");
              list.current?.scrollTo(0, 0);
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      {section === "Images" && places.length > 1 && (
        <label className="fluid-image-to">
          Placement
          <select value={place.id} onChange={(e) => setImageTarget(e.currentTarget.value)}>
            {places.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="fluid-explore-search">
        <Search size={17} aria-hidden />
        <input
          type="search"
          aria-label={"Search " + section.toLowerCase()}
          placeholder={`Search ${entries.length} ${section.toLowerCase()}`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            list.current?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && found.length === 1) {
              e.preventDefault();
              choose(found[0].prompt);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              list.current?.querySelector("button")?.focus();
            }
          }}
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery("")}>
            <X size={16} />
          </button>
        )}
        <span aria-live="polite" className="sr-only">
          {found.length} {section.toLowerCase()}
        </span>
      </div>
      <div id={id} className="fluid-browser" data-category={section} ref={list}>
        {found.map(({ name, prompt, preview, detail }, index) => (
          <button
            type="button"
            key={name}
            onClick={() => choose(prompt)}
            aria-label={name}
            aria-describedby={detail ? `fluid-description-${index}` : undefined}
            title={prompt}
          >
            <span className="fluid-sample" aria-hidden>
              {preview}
            </span>
            <span className="fluid-sample-caption">
              <b>{name}</b>
              {detail && <small id={`fluid-description-${index}`}>{detail}</small>}
            </span>
            <ArrowUpLeft size={16} aria-hidden />
          </button>
        ))}
        {!found.length && (
          <div className="fluid-no-matches">
            <GalleryHorizontal size={32} aria-hidden />
            <b>No matching {section.toLowerCase()}</b>
            <button className="fluid-action" onClick={() => setQuery("")}>
              Show all
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
