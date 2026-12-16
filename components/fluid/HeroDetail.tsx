import {
  ArrowDown,
  Bookmark,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";
import type { Part } from "@/lib/fluid/design";
import { eventLabel } from "@/lib/fluid/programme";
import { featureSource } from "@/lib/fluid/feature";
import { cartTotals, parsePrice } from "@/lib/fluid/price";
import { useInteractions, useScratch } from "./Interactions";
import { RowScope, useBookmarks, useRowKeys } from "./RowState";

type Action = { part: Part; jump: (id: string) => void };

function Programme({ part, jump }: Action) {
  // The hero can remount when its composition changes. The event belongs
  // to the same schedule as the bookmark and follows its row through sorts.
  const keys = useRowKeys();
  const [featured, setFeatured] = useScratch(part, "featured-event", keys[0]);
  const change = (next: number) => setFeatured(keys[next]);
  const items = part.items;
  const index = Math.max(0, keys.indexOf(featured));
  const item = items[index];
  const saved = useBookmarks(part);
  const marked = saved.values.includes(index);
  const count = items.length;
  return (
    <div className="fd-live-detail" role="group" aria-label="Featured event">
      <button className="fd-feature-link" type="button" onClick={() => jump(part.id)}>
        <CalendarDays size={23} aria-hidden />
        <span className="sr-only">See schedule for </span>
        <span aria-live="polite" aria-atomic="true" data-source-id={part.id} data-source-row={index}>
          <small data-edit-field={item.meta ? "meta" : item.tag ? "tag" : undefined}>
            {item.meta ? eventLabel(item.meta) : item.tag || "On the calendar"}
          </small>
          <strong data-edit-field="title">{item.title}</strong>
        </span>
      </button>
      <div className="fd-feature-actions">
        <button
          type="button"
          aria-label={"Bookmark " + item.title}
          title={marked ? "Remove from saved" : "Save to your schedule"}
          aria-pressed={marked}
          onClick={() => saved.toggle(index)}
        >
          {marked ? <Check size={18} /> : <Bookmark size={18} />}
        </button>
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous event"
              onClick={() => change((index + count - 1) % count)}
            >
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Next event" onClick={() => change((index + 1) % count)}>
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Shopping({ part, jump }: Action) {
  const { offer, bagFor, design } = useInteractions();
  const bag = bagFor?.(part);
  if (!bag) return null;
  const count = Object.values(bag.quantities).reduce((n, v) => n + v, 0);
  if (!count && design?.siteStyle && design.siteStyle === design.theme.style) return null;
  const total = cartTotals(
    part.items.map((row) => parsePrice(row.meta)),
    bag.quantities,
    offer?.active ? offer.percent : 0,
  );
  return (
    <div className="fd-live-detail" role="group" aria-label="Shopping bag preview">
      <button type="button" className="fd-feature-link" onClick={() => jump(part.id)}>
        <ShoppingBag size={23} aria-hidden />
        <span>
          <small>{count ? "Shopping bag" : "In the collection"}</small>
          <strong>
            {count
              ? count + (count === 1 ? " item" : " items") + (total !== "—" ? " · " + total : "")
              : part.items.length + (part.items.length === 1 ? " product" : " products")}
          </strong>
        </span>
        <ArrowDown size={17} aria-hidden />
      </button>
    </div>
  );
}

export default function HeroDetail({ part, jump }: Action) {
  const { design } = useInteractions();
  const feature = part.settings.feature;
  const source = design && featureSource(design, feature);
  if (!source) return null;
  if (feature === "bag") return <Shopping part={source} jump={jump} />;
  return (
    <RowScope key={source.id} part={source}>
      <Programme part={source} jump={jump} />
    </RowScope>
  );
}
