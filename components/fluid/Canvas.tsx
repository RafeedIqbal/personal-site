"use client";
import { useRowKeys, RowScope } from "./RowState";

import {
  createContext,
  memo,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  JSONUIProvider,
  Renderer,
  type ComponentRegistry,
  type ComponentRenderProps,
} from "@json-render/react";
import SectionBoundary from "./SectionBoundary";
import EraArt from "./EraArt";
import Signature from "./Signature";
import { destinations, shortcuts } from "@/lib/fluid/feature";
import HeroDetail from "./HeroDetail";
import { Market } from "./Market";
import { useReadingPosition } from "./useReadingPosition";
import { LiveGuide } from "./LiveGuide";
import { CompositionHero } from "./Composition";
import { isComposition } from "@/lib/fluid/compositions";
import { currentMode } from "@/lib/fluid/modes";
import { contrast, palette, readableTheme } from "@/lib/fluid/colors";
import type { Spec } from "@json-render/core";
import {
  ArrowUp,
  ArrowDown,
  ChevronDown,
  PanelsTopLeft,
  ArrowUpRight,
  Bolt,
  Camera,
  Compass,
  Disc3,
  Flower2,
  Heart,
  House,
  Mail,
  FileText,
  LayoutGrid,
  ShoppingBag,
  CalendarDays,
  Menu,
  PanelLeft,
  PanelRight,
  Plus,
  Star,
  Waves,
} from "lucide-react";
import { alignment, headingAlignment } from "@/lib/fluid/alignment";
import { direction, displayTheme, hasEdition, motifFor } from "@/lib/fluid/directions";
import { isExtra, transactionNotice } from "@/lib/fluid/elements";
import Extra from "./extra/Extra";
import Interactions, { type ShowMode } from "./Interactions";
import { kinds, type Design, type Part } from "@/lib/fluid/design";
import { pattern, sectionSurface, sectionTokens, tokens } from "./theme";
import { Collection, DataTable, Panels, Picture } from "./Collections";
import { Calculator, Countdown, Dashboard, LocalForm, Plans, Playlist, Poll, Tasks, Ticker } from "./Widgets";
import Dialog from "./Dialog";
import { jump, retainFocus, revealControl, useTitleFit } from "./fit";

const Selection = createContext<string | undefined>(undefined);
const Comparing = createContext(false);
const PageContext = createContext<Design | null>(null);
function usePage() {
  const design = useContext(PageContext);
  if (!design) throw new Error("Missing page context.");
  return design;
}

function Link({
  id,
  children,
  current,
  close,
  className,
}: {
  id: string;
  children: ReactNode;
  current?: boolean;
  close?: () => void;
  className?: string;
}) {
  return (
    <a
      href={"#fd-" + id}
      data-edit-label={id === "top" ? undefined : id}
      aria-current={current ? "location" : undefined}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        if (close) {
          close();
          requestAnimationFrame(() => jump(id));
        } else jump(id);
      }}
    >
      {children}
    </a>
  );
}
const icons = {
  star: Star,
  disc: Disc3,
  flower: Flower2,
  waves: Waves,
  bolt: Bolt,
  heart: Heart,
  camera: Camera,
  compass: Compass,
};
function Mark({ part }: { part: Part }) {
  const icon = part.settings.icon;
  if (!icon || icon === "none") return null;
  const Shape = icons[icon];
  return <Shape aria-hidden size="1.1em" />;
}

function distinctLink(section: Part, list: Part[], format: (part: Part) => string) {
  const label = format(section);
  const same = list.filter((p) => format(p) === label);
  const index = same.findIndex((p) => p.id === section.id);
  return index > 0 ? label + " " + (index + 1) : label;
}
function DestinationIcon({ kind }: { kind?: Part["kind"] }) {
  const Shape = !kind
    ? House
    : ["gallery", "image", "slideshow", "filmstrip"].includes(kind)
      ? Camera
      : ["form", "guestbook", "newsletter"].includes(kind)
        ? Mail
        : ["article", "faq", "code", "directory"].includes(kind)
          ? FileText
          : ["schedule", "calendar", "workspace", "reservation"].includes(kind)
            ? CalendarDays
            : ["products", "pricing", "checkout", "wishlist"].includes(kind)
              ? ShoppingBag
              : ["playlist", "piano", "sequencer"].includes(kind)
                ? Disc3
                : LayoutGrid;
  return <Shape size={17} aria-hidden />;
}
function JumpList({ part, close }: { part: Part; close?: () => void }) {
  const design = usePage();
  const sections = destinations(design);
  const icons = hasEdition(design) && ["toolbar", "boxed"].includes(currentMode(design, part));
  const numbered =
    part.settings.variant === "numbered" ||
    (!part.settings.variant &&
      (design.theme.style === "index" ||
        (part.kind === "navbar" && direction(design.theme.style)?.nav === "numbered")));
  // The brand already goes home. A numbered index and the sidebar still
  // need a first row that tracks the top of the document.
  const branded =
    hasEdition(design) &&
    !numbered &&
    part.kind === "navbar" &&
    design.parts.some((p) => p.kind === "hero") &&
    sections.length > 1;
  const home = { id: "top", title: "Home", label: "Home", kind: undefined };
  const first = branded ? shortcuts(design)[0] : undefined;
  const primary = first && actions[first.kind] && first.kind !== "faq" ? first : undefined;
  const label = (part: Part) => (branded ? navLabel(part) : part.label || part.title);
  const links = primary
    ? [...sections.filter((p) => p !== primary), primary]
    : branded || (hasEdition(design) && part.kind === "footer")
      ? sections
      : [home, ...sections];
  const comparing = useContext(Comparing);
  const { index, current } = useReadingPosition(numbered && hasEdition(design) && !comparing, design);
  return (
    <div ref={index} className="fd-jumps" data-site-nav={branded || undefined}>
      {links.map((p, i) => (
        <Link
          key={p.id}
          id={p.id}
          close={close}
          current={p.id === current}
          className={primary === p ? "fd-nav-action" : undefined}
        >
          {icons && <DestinationIcon kind={p.kind} />}
          {numbered && <small aria-hidden="true">{String(i + 1).padStart(2, "0")}</small>}
          {primary === p ? shortcut(primary) : p.kind ? distinctLink(p, sections, label) : p.title}
          {part.kind === "links" && <ArrowUpRight size={20} />}
        </Link>
      ))}
    </div>
  );
}

function Navigation({ part }: { part: Part }) {
  const selected = useContext(Selection);
  const design = usePage();
  const [open, setOpen] = useState(false);
  const side = part.kind === "sidebar";
  const nav = useRef<HTMLElement>(null);
  const sticky = part.settings.sticky;
  // Compare the actual text and gap widths. Font loading, edits and resizing
  // can all turn a single row into an overflowing navigation.
  useLayoutEffect(() => {
    const el = nav.current;
    if (side || !el) return;
    const bar = el.querySelector<HTMLElement>(".fd-nav-content")!;
    const brand = bar.querySelector<HTMLElement>(".fd-brand")!;
    const links = bar.querySelector<HTMLElement>(".fd-jumps")!;
    const page = el.closest<HTMLElement>(".fd-page")!;
    const update = () => {
      const style = getComputedStyle(bar);
      const free =
        bar.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        parseFloat(style.columnGap) -
        brand.offsetWidth;
      bar.dataset.compact = String(links.scrollWidth > free);
      page.style.setProperty(
        "--bar-height",
        el.offsetHeight + (el.dataset.variant === "pill" ? 16 : 0) + "px",
      );
      page.style.setProperty("--nav-offset", sticky ? el.offsetHeight + 16 + "px" : "0px");
    };
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    });
    // Crossing the mobile breakpoint reveals a previously hidden link row.
    // Measure immediately on resize so a wide menu cannot flash for a frame.
    window.addEventListener("resize", update);
    for (const node of [bar, brand, links]) observer.observe(node);
    update();
    return () => {
      window.removeEventListener("resize", update);
      observer.disconnect();
      cancelAnimationFrame(frame);
      page.style.removeProperty("--nav-offset");
      page.style.removeProperty("--bar-height");
    };
  }, [side, sticky, design]);
  const variant = currentMode(design, part);
  const place = alignment(design, part);
  const name = side ? "Sidebar" : "Navigation";
  const label = part.title === "Home" ? (design.name === "Navigation" ? "My site" : design.name) : part.title;
  const Icon = side ? (part.settings.side === "right" ? PanelRight : PanelLeft) : Menu;
  return (
    <nav
      ref={nav}
      data-sticky={sticky}
      data-icon={part.settings.icon}
      data-place={place.desktop}
      data-narrow={place.small}
      aria-label={name}
      data-id={part.id}
      data-picked={selected === part.id || undefined}
      data-part={part.kind}
      data-variant={variant}
      className={side ? "fd-sidebar" : "fd-navbar"}
      style={sectionTokens(design.theme, part)}
    >
      <div className="fd-nav-content">
        {side ? (
          <strong>
            <Mark part={part} />
            {label}
          </strong>
        ) : (
          <Link id="top" className="fd-brand">
            {part.settings.icon ? (
              <Mark part={part} />
            ) : (
              hasEdition(design) && <Signature theme={design.theme.style} />
            )}
            <span>{label}</span>
          </Link>
        )}
        <JumpList part={part} />
        <button
          className="fd-menu"
          type="button"
          aria-label={side ? label + " · Open sidebar" : "Open navigation"}
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Icon size={21} />
          {side && <span>{label}</span>}
        </button>
      </div>
      {open && (
        <Dialog className="fd-drawer" onClose={() => setOpen(false)} name={name}>
          <strong>{label}</strong>
          <JumpList part={part} close={() => setOpen(false)} />
        </Dialog>
      )}
    </nav>
  );
}

const actions: Partial<Record<Part["kind"], string>> = {
  pricing: "Compare plans",
  menu: "See the menu",
  products: "Shop the collection",
  gallery: "Explore the gallery",
  calendar: "Explore events",
  hours: "Plan a visit",
  team: "Meet the team",
  playlist: "Start listening",
  schedule: "View schedule",
  faq: "Read the FAQ",
  poll: "Cast a vote",
  form: "Get in touch",
  reservation: "Pick a time",
  guestbook: "Sign the guestbook",
  article: "Read the story",
  lookbook: "Open lookbook",
  tasks: "See tasks",
};
function navLabel(part: Part) {
  if (part.label) return part.label;
  const { title } = part;
  if (!/^[ -~‘’“”–—·…]+$/.test(title)) return title;
  if (part.kind === "faq" && /frequently asked questions/i.test(title)) return "FAQ";
  if (title.split(/\s+/).length <= 2) return title;
  const brief = title.replace(
    /^(?:check out|take a look at|explore|discover|view|meet|see|visit|about|read|browse|upcoming|more about)\s+(?:(?:our|the|my|their|your|us)\s+)?/i,
    "",
  );
  const category =
    /\b(checklist|events|updates|photos|directions|exhibitions|tickets|menu|locations|pricing|calendar|workshops|lessons|classes|lineup|services|hours|team|program|questions|reviews|highlights|schedule|dates)$/i.exec(
      brief,
    );
  const name = brief.split(/\s+/).length <= 2 ? brief : (category?.[1] ?? title);
  return name[0].toUpperCase() + name.slice(1);
}

function shortcut(part: Part) {
  const text = part.label || part.title;
  if (!/^[ -~‘’“”–—·…]+$/.test(text)) return text;
  if (
    part.label &&
    !/^(?:schedule|team|hours|calendar|gallery|menu|faq|products|pricing|playlist|poll|events|(?:upcoming )?(?:rides|runs|classes|shows|workshops|sessions|tours|concerts|hikes|gigs))$/i.test(
      text,
    )
  )
    return text;
  if (
    part.kind === "schedule" &&
    /\b(?:runs|rides|classes|gigs|screenings|shows|events|hikes|sessions|concerts|tours|workshops)\b/i.test(
      text,
    )
  )
    return (
      "See " +
      text
        .match(
          /\b(?:runs|rides|classes|gigs|screenings|shows|events|hikes|sessions|concerts|tours|workshops)\b/i,
        )![0]
        .toLowerCase()
    );
  return actions[part.kind] ?? text;
}

function Hero({ part }: { part: Part }) {
  const design = usePage();
  const style = design.theme.style;
  const heading = useTitleFit(part, design.theme);
  const art = part.image ?? (style === "orbital" ? "saturn" : null);
  const variant = currentMode(design, part);
  const site = design.siteStyle === design.theme.style;
  const broad = site && !!art && ["stack", "banner", "panorama", "editorial"].includes(variant);
  const styledTitle =
    site &&
    (design.theme.heading ?? palette(design.theme)[3]) === "serif" &&
    !part.settings.font &&
    part.title.length <= 44
      ? /^(.+?\s+)(\S+)$/u.exec(part.title)
      : null;
  const framed =
    hasEdition(design) &&
    (style === "orbital" || style === "y2k") &&
    ["split", "circle", "reverse"].includes(variant);
  const detail = part.settings.feature && <HeroDetail part={part} jump={jump} />;
  const inset =
    art &&
    [
      "split",
      "circle",
      "arch",
      "reverse",
      "porthole",
      "inset",
      "stair",
      "lattice",
      "disc",
      "fieldnotes",
      "handset",
      "dispatch",
    ].includes(variant);
  const links = shortcuts(design);
  const label = (item: Part) => (hasEdition(design) ? shortcut(item) : item.label || item.title);
  const kicker =
    part.label &&
    part.label !== part.title &&
    !/^(?:home|hero|header|start|intro|welcome|top|cover|overview)$/i.test(part.label);
  const titleNode = (
    <>
      {kicker && (
        <span className="fd-kicker" data-edit-field="label">
          {part.label}
        </span>
      )}
      <h1 ref={heading} data-edit-field="title">
        <Mark part={part} />
        {styledTitle ? (
          <>
            {styledTitle[1]}
            <em>{styledTitle[2]}</em>
          </>
        ) : (
          part.title
        )}
      </h1>
    </>
  );
  const caption = (
    <>
      {part.text && <p data-edit-field="text">{part.text}</p>}
      {links.length > 0 && (
        <div className="fd-shortcuts">
          {links.map((item, i) => (
            <Link key={item.id} className={i === 0 ? "fd-button" : "fd-secondary"} id={item.id}>
              {distinctLink(item, links, label)}
              {style !== "orbital" && <ArrowDown aria-hidden size={17} />}
            </Link>
          ))}
        </div>
      )}
    </>
  );
  if (isComposition(variant)) {
    return (
      <>
        <CompositionHero
          layout={variant}
          art={art}
          title={part.title}
          heading={titleNode}
          caption={
            <>
              {caption}
              {inset && detail}
            </>
          }
          hasCaption={!!part.text || links.length > 0 || !!(inset && detail)}
        />
        {!inset && detail}
      </>
    );
  }
  return (
    <>
      <div className="fd-hero" data-era={framed ? style : undefined} data-layout={variant} data-art={!!art}>
        <div className="fd-hero-copy">
          {titleNode}
          {caption}
          {inset && detail}
        </div>
        {art && broad ? (
          <div className="fd-lead-media">
            <Picture image={art} priority />
            {detail}
          </div>
        ) : (
          art &&
          (framed ? (
            <EraArt image={art} jewel={style === "y2k"} />
          ) : (
            <Picture image={art} priority className={art === "saturn" ? "fd-planet" : ""} />
          ))
        )}
      </div>
      {!inset && !broad && detail}
    </>
  );
}

function Action({ part }: { part: Part }) {
  const [open, setOpen] = useState(false);
  const { destination, variant, width } = part.settings;
  const reveal = variant === "reveal";
  const design = usePage();
  const target = destination && design.parts.find((item) => item.id === destination);
  const atlas = hasEdition(design);
  const Glyph = destination ? ArrowDown : reveal ? ChevronDown : PanelsTopLeft;
  const title =
    atlas && target && part.title === "Open a note" ? "Go to " + (target.label || target.title) : part.title;
  return (
    <>
      <button
        className="fd-button"
        type="button"
        aria-haspopup={variant === "jump" || reveal ? undefined : "dialog"}
        aria-expanded={reveal ? open : undefined}
        style={{ width }}
        onClick={() => (destination ? jump(destination) : setOpen((previous) => !previous))}
      >
        <Mark part={part} />
        {title}
        {atlas && !part.settings.icon && <Glyph size={18} aria-hidden />}
      </button>
      {open && reveal && <p className="fd-reveal">{part.text}</p>}
      {open && !reveal && !destination && (
        <Dialog name={part.title} className="fd-note" onClose={() => setOpen(false)}>
          <h2>{part.title}</h2>
          <p>{part.text}</p>
        </Dialog>
      )}
    </>
  );
}

function Content({ part, primary }: { part: Part; primary: boolean }) {
  const page = usePage();
  const keys = useRowKeys();
  if (isExtra(part.kind))
    return (
      <Extra
        part={part}
        theme={page.theme}
        primary={primary}
        motion={part.settings.motion !== false && page.theme.motion !== false}
      />
    );
  switch (part.kind) {
    case "hero":
      return <Hero part={part} />;
    case "article":
      return (
        <div className="fd-prose">
          {part.image && <Picture image={part.image} />}
          {part.text && (
            <div className="fd-column">
              {part.text.split(/\n+/).map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
          )}
        </div>
      );
    case "image":
      return (
        part.image && (
          <figure>
            <Picture image={part.image} />
            {part.text && <figcaption>{part.text}</figcaption>}
          </figure>
        )
      );
    case "quote":
      return (
        <figure>
          <blockquote>{part.text}</blockquote>
          <figcaption>{part.title}</figcaption>
        </figure>
      );
    case "gallery":
    case "cards":
      return <Collection part={part} />;
    case "table":
      return <DataTable part={part} />;
    case "guestbook":
    case "form":
      return <LocalForm part={part} />;
    case "schedule":
    case "tabs":
      return <Panels part={part} />;
    case "pricing":
      return <Plans part={part} />;
    case "tasks":
      return <Tasks part={part} />;
    case "poll":
      return <Poll part={part} />;
    case "playlist":
      return <Playlist part={part} />;
    case "calculator":
      return <Calculator />;
    case "dashboard":
      return <Dashboard part={part} />;
    case "countdown":
      return <Countdown part={part} />;
    case "ticker":
      return <Ticker part={part} />;
    case "faq":
      return (
        <div className="fd-faq">
          {part.items.map((item, i) => (
            <details key={keys[i]} name={"questions-" + part.id}>
              <summary>
                {item.title}
                <Plus size={20} />
              </summary>
              <p>{item.text}</p>
            </details>
          ))}
        </div>
      );
    case "timeline":
      return (
        <ol className="fd-timeline">
          {part.items.map((item, i) => (
            <li key={i}>
              <span>
                {part.settings.variant === "numbered" && <b aria-hidden>{String(i + 1).padStart(2, "0")}</b>}
                {item.meta}
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      );
    case "stats":
      return (
        <dl className="fd-stats">
          {part.items.map((item, i) => (
            <div key={i}>
              <dt>{item.title}</dt>
              <dd>{item.meta || item.text}</dd>
            </div>
          ))}
        </dl>
      );
    case "button":
      return <Action part={part} key={part.settings.variant} />;
    case "links":
      return <JumpList part={part} />;
    case "footer":
      return (
        <div className="fd-foot">
          <p>
            {part.settings.variant === "links" &&
              hasEdition(page) &&
              ((part.text || part.title) === page.name ||
                !(part.text || part.title).toLowerCase().includes(page.name.toLowerCase())) && (
                <strong>{page.name}</strong>
              )}
            {(part.settings.variant !== "links" ||
              !hasEdition(page) ||
              (part.text || part.title) !== page.name) &&
              (part.text || part.title)}
          </p>
          {part.settings.variant === "links" && <JumpList part={part} />}
          <Link id="top">
            Back to top <ArrowUp size={16} />
          </Link>
        </div>
      );
  }
}

function Section({ element }: ComponentRenderProps<{ id: string }>) {
  const design = usePage();
  const part = design.parts.find((p) => p.id === element.props.id)!;
  const selected = useContext(Selection);
  const comparing = useContext(Comparing);
  if (part.kind === "navbar" || part.kind === "sidebar") return <Navigation part={part} />;
  const separator = part.kind === "divider" && !part.label;
  const title =
    !separator && !["hero", "masthead", "ticker", "footer", "quote", "image", "button"].includes(part.kind);
  const place = alignment(design, part);
  const heading = title ? headingAlignment(design, part) : undefined;
  const ownTitle = [
    "crm",
    "divider",
    "envelope",
    "postcard",
    "ticket",
    "kinetic",
    "textmask",
    "roundtype",
    "slidingtext",
    "anaglyph",
    "letterpress",
    "marqueeart",
    "byline",
  ].includes(part.kind);
  const surface = sectionSurface(design, part);
  const Tag = separator ? "div" : part.kind === "footer" ? "footer" : "section";
  const isFirst =
    !design.parts.some((p) => p.kind === "hero") &&
    design.parts.find(
      (p) => !["navbar", "sidebar", "ticker", "divider", "quote", "image", "button"].includes(p.kind),
    ) === part;
  const Heading = isFirst ? "h1" : "h2";
  const hasNotice =
    ["products", "seating", "reservation", "fundraiser"].includes(part.kind) &&
    part.text === transactionNotice;
  return (
    <Tag
      style={sectionTokens(design.theme, surface ?? part)}
      data-surface={surface ? "band" : undefined}
      data-heading-ink={!!design.theme.headingColor || undefined}
      data-low-key={
        (part.kind === "playlist" &&
          contrast(
            (surface ?? part).settings.background ?? readableTheme(design.theme).background,
            "#ffffff",
          ) >= 5) ||
        undefined
      }
      id={comparing ? undefined : "fd-" + part.id}
      data-id={part.id}
      data-picked={selected === part.id || undefined}
      data-part={part.kind}
      data-motion={part.settings.motion}
      data-density={part.settings.density}
      data-crop={part.settings.crop}
      data-variant={part.settings.variant}
      data-align={part.settings.align}
      data-place={place.desktop}
      data-narrow={place.small}
      data-explicit={
        !!(
          part.settings.align ||
          part.settings.mobilealign ||
          design.theme.mobilealign ||
          (design.theme.align && !["auto", "alternate"].includes(design.theme.align))
        )
      }
      data-columns={part.settings.columns}
      data-phone-cols={part.settings.mobile}
      data-constrained={!!part.settings.width}
      tabIndex={separator ? undefined : -1}
      className="fd-section"
      onClickCapture={retainFocus}
      role={separator ? "separator" : undefined}
      aria-label={separator ? undefined : part.title}
    >
      <div className="fd-inner">
        {title && (
          <div
            className={ownTitle ? "sr-only" : "fd-intro"}
            data-place={heading?.desktop}
            data-narrow={heading?.small}
          >
            <Heading data-edit-field="title">
              <Mark part={part} />
              {part.title}
            </Heading>
            {part.kind === "workspace" && part.title === "Night Market" && <Market />}
            {!["article", "dashboard", "code", "coupon", "specimen", "scratch", "byline"].includes(
              part.kind,
            ) &&
              !hasNotice &&
              part.text && <p>{part.text}</p>}
          </div>
        )}
        {design.parts.length === 1 && part.kind !== "crm" && <LiveGuide part={part} />}
        <RowScope part={part}>
          <Content part={part} primary={isFirst} />
        </RowScope>
      </div>
    </Tag>
  );
}

function SafeSection(props: ComponentRenderProps<{ id: string }>) {
  const part = usePage().parts.find((p) => p.id === props.element.props.id);
  if (!part) return null;
  return (
    <SectionBoundary part={part}>
      <Section {...props} />
    </SectionBoundary>
  );
}

function Frame({ children }: ComponentRenderProps) {
  const design = usePage();
  const side = design.parts.find((p) => p.kind === "sidebar");
  return (
    <div className="fd-frame" data-side={side ? (side.settings.side ?? "left") : undefined}>
      {children}
    </div>
  );
}

// Only stable IDs go into json-render. Visitor text cannot become an expression,
// binding, action, component name or URL. All edges are constructed here.
function compile(design: Design): Spec {
  const navbar = design.parts.find((p) => p.kind === "navbar");
  const sidebar = design.parts.find((p) => p.kind === "sidebar");
  const content = design.parts.filter((p) => p !== navbar && p !== sidebar).map((p) => p.id);
  const elements: Spec["elements"] = {
    root: { type: "Root", props: {}, children: navbar ? [navbar.id, "frame"] : ["frame"] },
    frame: { type: "Frame", props: {}, children: sidebar ? [sidebar.id, "body"] : ["body"] },
    body: { type: "Body", props: {}, children: content },
  };
  for (const { kind, id, version } of design.parts)
    elements[id] = { type: kind + "@" + version, props: { id } };
  return { root: "root", elements };
}
// A dashboard followed by analytical widgets reads like an application.
// Keep DOM order and stable children when the grid collapses or is edited.
function Body({ children }: ComponentRenderProps) {
  const design = usePage();
  const content = design.parts.filter((p) => !["navbar", "sidebar", "ticker", "footer"].includes(p.kind));
  const panel = (p: Part) =>
    [
      "table",
      "trend",
      "stats",
      "tasks",
      "budget",
      "notes",
      "sparks",
      "metrics",
      "progress",
      "ranking",
      "donut",
      "histogram",
      "radar",
      "heatmap",
    ].includes(p.kind) && !p.settings.width;
  const dashboard = hasEdition(design) && content[0]?.kind === "dashboard" && content.length > 1;
  const split = dashboard && content.length === 3 && content.slice(1).every(panel);
  return (
    <div className="fd-content" data-insights={dashboard ? (split ? "split" : "single") : undefined}>
      {children}
    </div>
  );
}
const registry: ComponentRegistry = {
  Root: ({ children }) => <>{children}</>,
  Frame,
  Body,
  ...Object.fromEntries(kinds.map((kind) => [kind + "@1", SafeSection])),
};

function Canvas({
  design: source,
  selected,
  comparing = false,
  showMode,
  suggest,
}: {
  design: Design;
  selected?: string;
  comparing?: boolean;
  showMode?: ShowMode;
  suggest?: (prompt: string) => void;
}) {
  const design = useMemo(() => {
    const theme = displayTheme(source);
    return theme === source.theme ? source : { ...source, theme };
  }, [source]);
  const spec = useMemo(() => compile(design), [design]);
  return (
    <Selection.Provider value={selected}>
      <Comparing.Provider value={comparing}>
        <PageContext.Provider value={design}>
          <div
            id={comparing ? undefined : "fd-top"}
            onFocusCapture={revealControl}
            tabIndex={-1}
            className="fd-page"
            data-style={design.theme.style}
            data-site={design.siteStyle === design.theme.style || undefined}
            data-flow={design.theme.align}
            data-treatment={direction(design.theme.style)?.treatment}
            data-edition={hasEdition(design) ? "atlas" : undefined}
            data-motif={
              hasEdition(design) && design.siteStyle !== design.theme.style
                ? motifFor(design.theme.style)
                : undefined
            }
            data-display={design.theme.heading ?? palette(design.theme)[3]}
            data-motion={design.theme.motion}
            data-pattern={pattern(design.theme)}
            style={tokens(design.theme)}
          >
            <Interactions design={design} showMode={showMode} suggest={suggest}>
              <JSONUIProvider registry={registry}>
                <Renderer registry={registry} spec={spec} />
              </JSONUIProvider>
            </Interactions>
          </div>
        </PageContext.Provider>
      </Comparing.Provider>
    </Selection.Provider>
  );
}

// Typing in the editor does not rerender the generated page or its widgets.
export default memo(Canvas);
