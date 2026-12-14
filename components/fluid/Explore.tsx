import { useRef, useState } from "react";
import { ArrowUpLeft, GalleryHorizontal, Search, X } from "lucide-react";
import { kinds, single, styles, type Design, type Kind } from "@/lib/fluid/design";
import { elements, isExtra } from "@/lib/fluid/elements";
import { termsFor } from "@/lib/fluid/aliases";
import { direction, exampleCommand, heroLayouts, styleNames } from "@/lib/fluid/directions";
import { palettes } from "@/lib/fluid/palettes";
import { addCommand, labelFor } from "@/lib/fluid/suggestions";
import { assetIds, images } from "@/lib/fluid/images";
import { imagePlaces, imageLabel } from "@/lib/fluid/pictures";
import { sites } from "@/lib/fluid/examples";
import { starters } from "@/lib/fluid/starters";
import Dialog from "./Dialog";
import { Picture } from "./Collections";

const groups = {
  base: "Page essentials",
  music: "Music & audio",
  visual: "Art & imagery",
  shop: "Shop & events",
  people: "People & teams",
  charts: "Data",
  tools: "Tools",
  play: "Interactive",
  print: "Editorial",
};

const categories: Partial<Record<Kind, keyof typeof groups>> = {
  playlist: "music",
  sequencer: "music",
  piano: "music",
  quote: "print",
  article: "print",
  timeline: "print",
  gallery: "visual",
  image: "visual",
  dashboard: "charts",
  table: "charts",
  stats: "charts",
  schedule: "shop",
  pricing: "shop",
  tasks: "tools",
  calculator: "tools",
  countdown: "tools",
  poll: "play",
  guestbook: "play",
};

// The position follows the full catalog, even when a search or an existing
// singleton hides a card. See scripts/fluid-previews.mts.
function sample(set: "elements" | "themes" | "covers", index: number) {
  const sheet = Math.floor(index / 12);
  const row = Math.floor((index % 12) / 4);
  return (
    <span
      className="fluid-example"
      data-preview={set}
      style={{
        backgroundImage: "url(/fluid/previews/" + set + "-" + sheet + ".webp)",
        backgroundPosition: (index % 4) * (100 / 3) + "% " + row * 50 + "%",
      }}
    />
  );
}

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
          preview: <Picture thumbnail image={key} />,
          detail: alt,
        };
      });
    case "Ideas":
      return starters.map(([name, image, prompt]) => ({
        name,
        prompt,
        preview: <Picture thumbnail image={image} />,
        detail: prompt,
      }));
    case "Elements":
      return kinds
        .filter((k) => !single.has(k) || !design?.parts.some((p) => p.kind === k))
        .map((k) => {
          const group = groups[categories[k] ?? (isExtra(k) ? elements[k].group : "base")];
          const label = labelFor(k);
          return {
            name: label[0].toUpperCase() + label.slice(1),
            prompt: addCommand(k),
            detail: group,
            search: termsFor(k).join(" "),
            preview: sample("elements", kinds.indexOf(k)),
          };
        });
    case "Themes":
      return styles
        .filter((k) => k !== design?.theme.style)
        .map((k) => {
          const look = direction(k);
          const name = styleNames[k];
          const [example, , summary, ...components] = sites[k];
          const prompt = design ? "Use the " + name + " theme" : exampleCommand(k);
          return {
            name,
            prompt,
            detail: design ? undefined : example,
            search: [k, look?.description, !design && [summary, ...components.map(labelFor)].join(" ")]
              .filter(Boolean)
              .join(" "),
            preview: sample("themes", styles.indexOf(k)),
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
          preview: sample("covers", heroLayouts.indexOf(k)),
        }));
  }
}

type Props = {
  design: Design | null;
  target: string;
  initialQuery: string;
  close: () => void;
  choose: (prompt: string) => void;
};
export default function Explore({ design, target, initialQuery, close, choose }: Props) {
  // Search all available categories until the visitor selects a particular one.
  const [category, setCategory] = useState<Category | null>(null);
  const section = category ?? (design ? "Elements" : "Ideas");
  const [query, setQuery] = useState(initialQuery);
  const search = useRef<HTMLInputElement>(null);
  const [group, setGroup] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const tabs: Category[] = design ? ["Elements", "Themes", "Colors"] : ["Ideas", "Elements", "Themes"];
  if (design?.parts.some((p) => p.kind === "hero")) tabs.push("Covers");
  const places = imagePlaces(design);
  if (places.length) tabs.push("Images");
  const [imageTarget, setImageTarget] = useState(target);
  const place = places.find((entry) => entry.id === imageTarget) ?? places[0];
  const entries = library(section, design, place).filter(
    (entry) => section !== "Elements" || !group || entry.detail === group,
  );
  const term = query.toLowerCase().trim();
  const across = !category && !!term;
  const pool = across
    ? tabs.flatMap((tab) =>
        (tab === section ? entries : library(tab, design, place)).map((item) => ({
          ...item,
          name: tab === "Images" ? item.name + " image" : item.name,
          detail: tab + (item.detail ? " · " + item.detail : ""),
        })),
      )
    : entries;
  const words = term.split(/\s+/);
  function rank(entry: Entry) {
    const name = entry.name.toLowerCase();
    return name === term ? 0 : name.startsWith(term) ? 1 : name.includes(term) ? 2 : 3;
  }
  const found = term
    ? pool
        .filter((entry) => {
          const text = [entry.name, entry.prompt, entry.search, entry.detail].join(" ").toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .sort((a, b) => rank(a) - rank(b))
    : entries;
  const uniqueMatch =
    found.length === 1 || (found.length > 1 && rank(found[0]) === 0 && rank(found[1]) !== 0);
  const id = "fluid-explore-results";
  return (
    <Dialog className="fluid-explore fluid-modal" name="Explore Fluid" onClose={close}>
      <h2>Explore Fluid</h2>
      <p>
        {section === "Themes" && !design
          ? "Send an example as shown for free, or edit its prompt to create a new site."
          : "Pick a prompt, then make it your own before sending."}
      </p>
      <div className="fluid-explore-tabs" role="group" aria-label="Browse by category">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={!across && section === tab}
            aria-controls={id}
            onClick={() => {
              setCategory(tab);
              setGroup("");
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
      <div className="fluid-explore-filters">
        <div className="fluid-explore-search">
          <Search size={17} aria-hidden />
          <input
            type="search"
            data-initial-focus
            ref={search}
            aria-label={!category ? "Search all categories" : "Search " + section.toLowerCase()}
            placeholder={
              !category
                ? "Search all categories"
                : section === "Elements"
                  ? `Search ${entries.length}`
                  : `Search ${entries.length} ${section.toLowerCase()}`
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              list.current?.scrollTo(0, 0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                // Native search fields otherwise consume Escape in some browsers.
                e.preventDefault();
                close();
                return;
              }
              if (e.key === "Enter" && uniqueMatch) {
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
            <button
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          )}
          <span aria-live="polite" className="sr-only">
            {found.length} {across ? "results" : section.toLowerCase()}
          </span>
        </div>
        {section === "Elements" && !across && (
          <select
            aria-label="Filter elements by group"
            aria-controls={id}
            value={group}
            onChange={(e) => {
              setCategory("Elements");
              setGroup(e.target.value);
              list.current?.scrollTo(0, 0);
            }}
          >
            <option value="">All</option>
            {Object.values(groups).map((label) => (
              <option key={label} value={label}>
                {label === "Page essentials" ? "Essentials" : label.split(" & ")[0]}
              </option>
            ))}
          </select>
        )}
      </div>
      <div
        id={id}
        className="fluid-browser"
        data-category={across ? "All" : section}
        ref={list}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          const button = (e.target as Element).closest("button");
          if (!button) return;
          e.preventDefault();
          if (e.key === "ArrowUp") {
            if (button.previousElementSibling instanceof HTMLButtonElement)
              button.previousElementSibling.focus();
            else search.current?.focus();
          } else if (button.nextElementSibling instanceof HTMLButtonElement)
            button.nextElementSibling.focus();
        }}
      >
        {found.map(({ name, prompt, preview, detail }, index) => (
          <button
            type="button"
            key={prompt}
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
            <b>No matching {across ? "results" : section.toLowerCase()}</b>
            <button
              className="fluid-action"
              onClick={() => {
                setQuery("");
                setGroup("");
              }}
            >
              Show all
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
