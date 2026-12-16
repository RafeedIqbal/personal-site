import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowUpLeft, GalleryHorizontal, Search, X } from "lucide-react";
import { kinds, single, styles, type Design, type Kind } from "@/lib/fluid/design";
import { compositions, isComposition } from "@/lib/fluid/compositions";
import { modeGallery, currentMode, modeLabel, canShow } from "@/lib/fluid/modes";
import { families } from "@/lib/fluid/editions";
import { collections } from "@/lib/fluid/sets/spec";
import { elements, isExtra } from "@/lib/fluid/elements";
import { termsFor } from "@/lib/fluid/aliases";
import { direction, exampleCommand, heroLayouts, styleNames } from "@/lib/fluid/directions";
import { palettes } from "@/lib/fluid/palettes";
import { addCommand, labelFor, trialCommand } from "@/lib/fluid/suggestions";
import { assetIds, images } from "@/lib/fluid/images";
import { imagePlaces, imageLabel } from "@/lib/fluid/pictures";
import { sites } from "@/lib/fluid/examples";
import { starters } from "@/lib/fluid/starters";
import { workspaceExamples } from "@/lib/fluid/sales/appearance";
import { views } from "@/lib/fluid/sales/options";
import type { SalesMode } from "@/lib/fluid/sales/schema";
import { trials } from "@/lib/fluid/trials";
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
  ...collections,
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

function groupFor(kind: Kind) {
  return groups[categories[kind] ?? (isExtra(kind) ? elements[kind].group : "base")];
}
const titleCase = (label: string) => label[0].toUpperCase() + label.slice(1);
const coverGroups = {
  press: "Editorial",
  forms: "Shapes",
  paper: "Print",
  devices: "Screens",
  immersive: "Immersive",
};
const classic = "Classics";
const onPage = "On this page";
const searchBatch = 60;

// The position follows the full catalog, even when a search or an existing
// singleton hides a card. See scripts/fluid-previews.mts.
function sample(set: "elements" | "themes" | "covers" | "variants" | "trials" | "workspace", index: number) {
  const sheet = Math.floor(index / 12);
  const row = Math.floor((index % 12) / 4);
  return (
    <span
      className="fluid-example"
      data-preview={set}
      style={
        {
          "--sheet-image": "url(/fluid/previews/" + set + "-" + sheet + ".webp?v=5)",
          backgroundPosition: (index % 4) * (100 / 3) + "% " + row * 50 + "%",
        } as CSSProperties
      }
    />
  );
}

type Entry = {
  name: string;
  prompt: string;
  search?: string;
  preview: React.ReactNode;
  detail?: string;
  group?: string;
  onPage?: boolean;
  disabled?: boolean;
};
type Category = "Workspace" | "Variants" | "Ideas" | "Elements" | "Themes" | "Colors" | "Covers" | "Images";

function library(
  category: Category,
  design: Design | null,
  place: ReturnType<typeof imagePlaces>[number],
  target: string,
): Entry[] {
  switch (category) {
    case "Workspace": {
      return [
        ...workspaceExamples.map((recipe, i) => ({ ...recipe, preview: sample("workspace", i) })),
        ...modeGallery.flatMap(({ kind, mode }, i) =>
          kind === "crm"
            ? [
                {
                  name: views[mode as SalesMode],
                  detail: "Keep your deals and selections",
                  group: "Views",
                  prompt: "Switch to " + views[mode as SalesMode] + " view",
                  preview: sample("variants", i),
                },
              ]
            : [],
        ),
      ];
    }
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
    case "Ideas": {
      const apps = trials.map(([kind, name, detail], index) => ({
        name,
        detail,
        group: "Live apps",
        search: [labelFor(kind), ...termsFor(kind)].join(" "),
        prompt: trialCommand(kind),
        preview: sample("trials", index),
      }));
      const sites = starters.map(([name, image, prompt]) => ({
        name,
        prompt,
        group: "Website ideas",
        preview: <Picture thumbnail image={image} />,
        detail: prompt,
      }));
      return [
        ...apps.slice(0, 3),
        ...sites.slice(0, 6),
        ...apps.slice(3, 9),
        ...sites.slice(6),
        ...apps.slice(9),
      ];
    }
    case "Elements":
      return kinds
        .filter((k) => !single.has(k) || !design?.parts.some((p) => p.kind === k))
        .map((k) => {
          const group = groupFor(k);
          const label = labelFor(k);
          return {
            name: titleCase(label),
            group,
            prompt: addCommand(k),
            detail: group,
            search: termsFor(k).join(" "),
            preview: sample("elements", kinds.indexOf(k)),
          };
        });
    case "Variants": {
      // A view change preserves the section id and its working state. When
      // two copies exist, only the selected one can be changed unambiguously.
      const entries: Entry[] = [];
      const matches = new Map<Kind, Design["parts"]>();
      for (const part of design?.parts ?? []) {
        const found = matches.get(part.kind) ?? [];
        found.push(part);
        matches.set(part.kind, found);
      }
      modeGallery.forEach(({ kind, mode }, i) => {
        const candidates = matches.get(kind) ?? [];
        const active = candidates.length === 1 ? candidates[0] : candidates.find((p) => p.id === target);
        if (active && design && currentMode(design, active) === mode) return;
        const label = labelFor(kind);
        const available = canShow(design, active, mode);
        const group = groupFor(kind);
        entries.push({
          name: titleCase(label) + " · " + modeLabel(mode),
          prompt: active
            ? "Make the " + label + " variant " + mode
            : addCommand(kind) + " in " + mode + " view",
          preview: sample("variants", i),
          detail: !available
            ? "Add a destination first"
            : active
              ? "Change view"
              : candidates.length
                ? "Add another"
                : group,
          search: [group, ...termsFor(kind)].join(" "),
          group,
          onPage: !!active,
          disabled: !available,
        });
      });
      return entries.sort((a, b) => Number(b.onPage) - Number(a.onPage));
    }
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
            group: look?.family ?? classic,
            detail: design ? (look?.family ?? classic) : example,
            search: [
              k,
              look?.family,
              look?.description,
              !design && [summary, ...components.map(labelFor)].join(" "),
            ]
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
    case "Covers": {
      const hero = design?.parts.find((p) => p.kind === "hero");
      return heroLayouts.flatMap((k, i) => {
        if (design && hero && currentMode(design, hero) === k) return [];
        const spec = isComposition(k) ? compositions[k] : null;
        const name = modeLabel(k, "hero");
        const group = spec ? coverGroups[spec.family] : classic;
        return [
          {
            name,
            group,
            detail: group,
            prompt: hero
              ? "Make the hero layout " + name.toLowerCase()
              : addCommand("hero") + " in " + name.toLowerCase() + " view",
            search: [k, "hero layout", spec?.description].join(" "),
            preview: sample("covers", i),
          },
        ];
      });
    }
  }
}
function categoriesFor(design: Design | null, canPlace: boolean) {
  const tabs: Category[] = design ? ["Elements", "Themes", "Colors"] : ["Ideas", "Elements", "Themes"];
  if (design?.parts.length === 1 && design.parts[0].kind === "crm") tabs.unshift("Workspace");
  if (design?.parts.some((p) => p.kind === "hero")) tabs.push("Covers");
  if (canPlace) tabs.push("Images");
  return tabs;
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
  const inApp = design?.parts.length === 1 && design.parts[0].kind === "crm";
  const section = category ?? (inApp ? "Workspace" : design ? "Elements" : "Ideas");
  const [query, setQuery] = useState(initialQuery);
  const search = useRef<HTMLInputElement>(null);
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(searchBatch);
  const list = useRef<HTMLDivElement>(null);
  const places = useMemo(() => imagePlaces(design), [design]);
  const tabs = categoriesFor(design, places.length > 0);
  const [imageTarget, setImageTarget] = useState(target);
  const place = places.find((entry) => entry.id === imageTarget) ?? places[0];
  const subTabs: Category[] = ["Elements", "Variants"];
  if (!tabs.includes("Covers")) subTabs.push("Covers");
  const browsing = subTabs.includes(section);
  const term = query.toLowerCase().trim();
  const across = !category && !!term;
  // Build the large search index once when global search opens. Reuse the
  // thumbnails for every keystroke and avoid fetching the whole catalog.
  const items = useMemo(() => {
    if (!across) return library(section, design, place, target);
    return [
      ...new Set<Category>([...categoriesFor(design, places.length > 0), "Covers", "Variants"]),
    ].flatMap((tab) =>
      library(tab, design, place, target).map((item) => ({
        ...item,
        name: tab === "Images" ? item.name + " image" : item.name,
        detail: tab + (item.detail ? " · " + item.detail : ""),
      })),
    );
  }, [across, section, design, place, places.length, target]);
  const choices =
    section === "Workspace"
      ? ["Workflows", "Workspace styles", "Views"]
      : section === "Elements" || section === "Variants"
        ? [
            ...(section === "Variants" && items.some((item) => item.onPage) ? [onPage] : []),
            ...Object.values(groups),
          ]
        : section === "Ideas"
          ? ["Live apps", "Website ideas"]
          : section === "Themes"
            ? [classic, ...families]
            : section === "Covers"
              ? [classic, ...Object.values(coverGroups)]
              : [];
  const entries = group
    ? items.filter((item) => (group === onPage ? item.onPage : group === item.group))
    : items;
  function switchTab(tab: Category) {
    setCategory(tab);
    setGroup("");
    setQuery("");
    list.current?.scrollTo(0, 0);
  }
  const matchTerm = term.replace(/\s*·\s*/g, " ");
  const words = matchTerm.split(/\s+/);
  function rank(entry: Entry) {
    const name = entry.name.toLowerCase().replace(/\s*·\s*/g, " ");
    return name === matchTerm ? 0 : name.startsWith(matchTerm) ? 1 : name.includes(matchTerm) ? 2 : 3;
  }
  const found = term
    ? entries
        .filter((entry) => {
          const text = [entry.name, entry.prompt, entry.search, entry.detail, entry.group]
            .join(" ")
            .toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .sort((a, b) => rank(a) - rank(b))
    : entries;
  // A single letter can match over 1,600 entries. Rank the full catalog,
  // then create the first page of matches so typing stays responsive.
  const shown = term ? found.slice(0, limit) : found;
  function more() {
    setLimit(limit + searchBatch);
    requestAnimationFrame(() => {
      list.current?.querySelectorAll("button")[limit]?.focus();
    });
  }
  // Some engines still download every CSS background in a skipped subtree.
  // Observe the card so a new row is ready just before it scrolls in.
  // Keep all labels, filters and keyboard targets in the accessibility tree.
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const cards = root.querySelectorAll<HTMLElement>(
      ".fluid-sample-card:not([data-near]):has(.fluid-example)",
    );
    if (!cards.length) return;
    if (typeof IntersectionObserver === "undefined") {
      cards.forEach((card) => {
        card.dataset.near = "";
      });
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          target.setAttribute("data-near", "");
          observer.unobserve(target);
        }
      },
      { root, rootMargin: "180px 0px" },
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [items, term, group, limit]);
  const uniqueMatch =
    found.length === 1 || (found.length > 1 && rank(found[0]) === 0 && rank(found[1]) !== 0);
  const id = "fluid-explore-results";
  return (
    <Dialog className="fluid-explore fluid-modal" name="Explore Fluid" onClose={close}>
      <h2>Explore Fluid</h2>
      <p>
        {inApp && !across && section === "Elements"
          ? "These add independent sections outside your sales workspace. Open Workspace to change how you work with existing deals."
          : section === "Workspace" && !across
            ? "Try a new workflow, layout or view on your current deals. Preview the change, then apply it or cancel."
            : section === "Variants" && design
              ? "Switch views to keep working with the same data, or add another tool."
              : section === "Ideas" && !across
                ? "Try a live app for free. Change its layout while you work."
                : section === "Themes" && !design
                  ? "Send an example as shown for free, or edit its prompt to create a new site."
                  : "Pick a prompt, then make it your own before sending."}
      </p>
      <div className="fluid-explore-tabs" role="group" aria-label="Browse by category">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={!across && (section === tab || (tab === "Elements" && browsing))}
            aria-controls={id}
            onClick={() => switchTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      {browsing && !across && (
        <div className="fluid-explore-switch" role="group" aria-label="Browse elements">
          {subTabs.map((tab) => (
            <button
              type="button"
              key={tab}
              aria-pressed={section === tab}
              aria-controls={id}
              onClick={() => switchTab(tab)}
            >
              {tab === "Elements" ? "Components" : tab}
              <span aria-hidden>
                {tab === "Elements"
                  ? kinds.length
                  : tab === "Variants"
                    ? modeGallery.length
                    : heroLayouts.length}
              </span>
            </button>
          ))}
        </div>
      )}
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
            placeholder={category ? `Search ${entries.length}` : "Search all"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(searchBatch);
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
              if (e.key === "Enter" && uniqueMatch && !found[0].disabled) {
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
        {choices.length > 0 && !across && (
          <select
            aria-label={"Filter " + section.toLowerCase() + " by group"}
            aria-controls={id}
            value={group}
            onChange={(e) => {
              setCategory(section);
              setGroup(e.target.value);
              list.current?.scrollTo(0, 0);
            }}
          >
            <option value="">All</option>
            {choices.map((label) => (
              <option key={label} value={label}>
                {label === "Page essentials" ? "Essentials" : label}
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
          const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
          const next = buttons.indexOf(button) + (e.key === "ArrowUp" ? -1 : 1);
          if (next < 0) search.current?.focus();
          else buttons[next]?.focus();
        }}
      >
        {shown.map(({ name, prompt, preview, detail, disabled }, index) => (
          <div className="fluid-sample-card" key={prompt}>
            <span className="fluid-sample" aria-hidden>
              {preview}
            </span>
            <span className="fluid-sample-caption">
              <button
                type="button"
                aria-disabled={disabled || undefined}
                onClick={() => !disabled && choose(prompt)}
                aria-describedby={detail ? `fluid-description-${index}` : undefined}
                title={disabled ? detail : prompt}
              >
                {name}
              </button>
              {detail && <small id={`fluid-description-${index}`}>{detail}</small>}
            </span>
            <ArrowUpLeft size={16} aria-hidden />
          </div>
        ))}
        {found.length > shown.length && (
          <button className="fluid-more-results" type="button" onClick={more}>
            Show more results · {shown.length} of {found.length}
          </button>
        )}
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
