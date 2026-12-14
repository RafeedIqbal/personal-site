"use client";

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
import { palette } from "@/lib/fluid/colors";
import type { Spec } from "@json-render/core";
import {
  ArrowUp,
  ArrowUpRight,
  Bolt,
  Camera,
  Compass,
  Disc3,
  Flower2,
  Heart,
  Menu,
  PanelLeft,
  PanelRight,
  Plus,
  Star,
  Waves,
} from "lucide-react";
import { alignment } from "@/lib/fluid/alignment";
import { direction } from "@/lib/fluid/directions";
import { isExtra, transactionNotice } from "@/lib/fluid/elements";
import Extra from "./extra/Extra";
import Interactions from "./Interactions";
import { kinds, type Design, type Part } from "@/lib/fluid/design";
import { pattern, tokens } from "./theme";
import { Collection, DataTable, Panels, Picture } from "./Collections";
import { Calculator, Countdown, Dashboard, LocalForm, Plans, Playlist, Poll, Tasks, Ticker } from "./Widgets";
import Dialog from "./Dialog";
import { revealControl, useTitleFit } from "./fit";

const Selection = createContext<string | undefined>(undefined);
const Comparing = createContext(false);
const PageContext = createContext<Design | null>(null);
function usePage() {
  const design = useContext(PageContext);
  if (!design) throw new Error("Missing page context.");
  return design;
}

function jump(id: string) {
  const el = document.getElementById("fd-" + id);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "start", behavior: "auto" });
}
function Link({
  id,
  children,
  close,
  className,
}: {
  id: string;
  children: ReactNode;
  close?: () => void;
  className?: string;
}) {
  return (
    <a
      href={"#fd-" + id}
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

function destinations(design: Design) {
  return design.parts.filter(
    (p) =>
      !["hero", "sidebar", "navbar", "ticker", "footer", "links", "button"].includes(p.kind) &&
      (!!p.label || !["divider", "quote", "image"].includes(p.kind)),
  );
}
function JumpList({ part, close }: { part: Part; close?: () => void }) {
  const design = usePage();
  const links = [{ id: "top", title: "Home", label: "Home" }, ...destinations(design)];
  const numbered =
    part.settings.variant === "numbered" ||
    (!part.settings.variant &&
      (design.theme.style === "index" ||
        (part.kind === "navbar" && direction(design.theme.style)?.nav === "numbered")));
  return (
    <div className="fd-jumps">
      {links.map((p, i) => (
        <Link key={p.id} id={p.id} close={close}>
          {numbered && <small aria-hidden="true">{String(i + 1).padStart(2, "0")}</small>}
          {p.label || p.title}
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
    const observer = new ResizeObserver(update);
    for (const node of [bar, brand, links]) observer.observe(node);
    update();
    return () => {
      observer.disconnect();
      page.style.removeProperty("--nav-offset");
      page.style.removeProperty("--bar-height");
    };
  }, [side, sticky, design]);
  const variant =
    part.settings.variant ??
    ((!side && direction(design.theme.style)?.nav) || (design.theme.style === "orbital" ? "toolbar" : "bar"));
  const place = alignment(design, part);
  const name = side ? "Sidebar" : "Navigation";
  const label = part.title === "Home" ? (design.name === "Navigation" ? "My site" : design.name) : part.title;
  const Icon = side ? (part.settings.side === "right" ? PanelRight : PanelLeft) : Menu;
  return (
    <nav
      ref={nav}
      data-sticky={sticky}
      data-place={place.desktop}
      data-narrow={place.small}
      aria-label={name}
      data-id={part.id}
      data-picked={selected === part.id || undefined}
      data-part={part.kind}
      data-variant={variant}
      className={side ? "fd-sidebar" : "fd-navbar"}
      style={tokens(design.theme, part)}
    >
      <div className="fd-nav-content">
        {side ? (
          <strong>
            <Mark part={part} />
            {label}
          </strong>
        ) : (
          <Link id="top" className="fd-brand">
            <Mark part={part} />
            <span>{label}</span>
          </Link>
        )}
        <JumpList part={part} />
        <button
          className="fd-menu"
          type="button"
          aria-label={"Open " + name.toLowerCase()}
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

function Hero({ part }: { part: Part }) {
  const design = usePage();
  const style = design.theme.style;
  const heading = useTitleFit(part, design.theme);
  const art = part.image ?? (style === "orbital" ? "saturn" : null);
  const variant =
    part.settings.variant ??
    direction(style)?.hero ??
    (style === "coast" || style === "index" ? "stack" : style === "orbital" || !art ? "center" : "split");
  const destinationsHere = destinations(design);
  const wall = destinationsHere.find((item) => item.kind === "guestbook");
  const links = destinationsHere.slice(0, 2);
  if (style === "orbital" && wall && !links.includes(wall)) links[1] = wall;
  return (
    <div className="fd-hero" data-layout={variant} data-art={!!art}>
      <div className="fd-hero-copy">
        <h1 ref={heading}>
          <Mark part={part} />
          {part.title}
        </h1>
        {part.text && <p>{part.text}</p>}
        {links.length > 0 && (
          <div className="fd-shortcuts">
            {links.map((item, i) => (
              <Link key={item.id} className={i === 0 ? "fd-button" : "fd-secondary"} id={item.id}>
                {item.label || item.title}
                {style !== "orbital" && <ArrowUpRight aria-hidden size={17} />}
              </Link>
            ))}
          </div>
        )}
      </div>
      {art && <Picture image={art} priority className={art === "saturn" ? "fd-planet" : ""} />}
    </div>
  );
}

function Action({ part }: { part: Part }) {
  const [open, setOpen] = useState(false);
  const { destination, variant, width } = part.settings;
  const reveal = variant === "reveal";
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
        {part.title}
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
            <details key={i} name={"questions-" + part.id}>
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
                {part.settings.variant === "numbered" ? i + 1 + ". " : ""}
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
          <p>{part.text || part.title}</p>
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
  const ownTitle = ["divider", "envelope", "postcard", "ticket"].includes(part.kind);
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
      style={tokens(design.theme, part)}
      id={comparing ? undefined : "fd-" + part.id}
      data-id={part.id}
      data-picked={selected === part.id || undefined}
      data-part={part.kind}
      data-motion={part.settings.motion}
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
      role={separator ? "separator" : undefined}
      aria-label={separator ? undefined : part.title}
    >
      <div className="fd-inner">
        {title && (
          <div className={ownTitle ? "sr-only" : "fd-intro"}>
            <Heading>
              <Mark part={part} />
              {part.title}
            </Heading>
            {!["article", "dashboard", "code", "coupon", "specimen", "scratch"].includes(part.kind) &&
              !hasNotice &&
              part.text && <p>{part.text}</p>}
          </div>
        )}
        <Content part={part} primary={isFirst} />
      </div>
    </Tag>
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
const registry: ComponentRegistry = {
  Root: ({ children }) => <>{children}</>,
  Frame,
  Body: ({ children }) => <div className="fd-content">{children}</div>,
  ...Object.fromEntries(kinds.map((kind) => [kind + "@1", Section])),
};

function Canvas({
  design,
  selected,
  comparing = false,
}: {
  design: Design;
  selected?: string;
  comparing?: boolean;
}) {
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
            data-flow={design.theme.align}
            data-treatment={direction(design.theme.style)?.treatment}
            data-display={design.theme.heading ?? palette(design.theme)[3]}
            data-motion={design.theme.motion}
            data-pattern={pattern(design.theme)}
            style={tokens(design.theme)}
          >
            <Interactions design={design}>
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
