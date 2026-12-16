import { useLayoutEffect, useState, type PointerEvent } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  CopyPlus,
  ImageIcon,
  RotateCcw,
  Shuffle,
  Trash2,
} from "lucide-react";
import {
  fonts,
  sectionIcons,
  styles,
  patterns,
  type Design,
  type Part,
  type Settings,
  type Theme,
} from "@/lib/fluid/design";
import { changeCopy, copyLimit, copyValue, relativePoint, type Target } from "@/lib/fluid/visual";
import { styleNames, displayTheme } from "@/lib/fluid/directions";
import { modesFor, canShow, currentMode, modeLabel, setMode } from "@/lib/fluid/modes";
import { sectionLimits, type Arrangement } from "@/lib/fluid/sections";
import { palette, visible, visibleAccent, contrast } from "@/lib/fluid/colors";
import { remixColors } from "@/lib/fluid/colorways";
import { images, assetIds, type ImageId } from "@/lib/fluid/images";
import { featureSource, sources } from "@/lib/fluid/feature";
import { focusFor } from "@/lib/fluid/focal";
import { imagePlaces } from "@/lib/fluid/pictures";
import { subjectImages } from "@/lib/fluid/subjects";
import type { Device } from "./Inspector";
import { sectionNode, type Stage } from "./VisualTargets";
import { Picture } from "./Collections";
import { faces, sectionSurface } from "./theme";

type Paint = "background" | "ink" | "accent" | "headingColor";
type Dim =
  "spacing" | "radius" | "width" | "size" | "height" | "columns" | "mobile" | "bins" | "focalX" | "focalY";
export type Mutate = (fn: (d: Design) => void, key?: string) => boolean;
type Preview = {
  stage: Stage;
  device: Device;
  setDevice: (value: Device) => void;
};
type Props = Preview & {
  design: Design;
  targets: Target[];
  select: (target: Target) => void;
  update: Mutate;
  arrange: (id: string, change: Arrangement) => void;
};

const colorLabels = {
  background: "Background",
  ink: "Text color",
  accent: "Accent",
  headingColor: "Headings",
};
function Color({
  name,
  value,
  change,
  reset,
}: {
  name: Paint;
  value: string;
  change: (color: string) => void;
  reset?: () => void;
}) {
  const [text, set] = useState<string>();
  const label = colorLabels[name];
  return (
    <div className="fve-color">
      <span>{label}</span>
      <div>
        <label style={{ background: value }}>
          <input
            type="color"
            aria-label={label + " picker"}
            value={value}
            onChange={(e) => {
              set(undefined);
              change(e.target.value);
            }}
          />
        </label>
        <input
          aria-label={label + " hex"}
          value={text ?? value}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            set(next);
            if (/^#?[a-f0-9]{6}$/i.test(next)) change("#" + next.replace("#", "").toLowerCase());
          }}
          onBlur={() => set(undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </div>
      <button
        type="button"
        aria-label={"Reset " + label}
        title={"Reset " + label}
        onClick={reset}
        disabled={!reset}
      >
        <RotateCcw size={13} />
      </button>
    </div>
  );
}

// Measure the *rendered* image. A layout, font or viewport change can
// resize its content box without changing the saved focus percentages.
function usePhotoWindow(stage: Stage, id: string, layout: string, image?: ImageId) {
  // ResizeObserver reports after layout. A new device, composition, or
  // subject must not display the previous photo's crop while it measures.
  const key = [id, layout, image].join(":");
  const [frame, setFrame] = useState<{ key: string; width: number; height: number }>();
  useLayoutEffect(() => {
    if (!image) return;
    const node = sectionNode(stage, id)?.querySelector<HTMLImageElement>("img.fd-picture");
    if (!node) return;
    const observer = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        if (!width || !height) return;
        const size = images[image];
        const relative = width / height / (size.width / size.height);
        const cover = getComputedStyle(node).objectFit === "cover";
        setFrame({
          key,
          width: cover ? Math.min(100, relative * 100) : 100,
          height: cover ? Math.min(100, 100 / relative) : 100,
        });
      },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [stage, id, image, key]);
  return frame?.key === key ? frame : undefined;
}

function Framing({
  device,
  setDevice,
  frame,
  image,
  settings,
  move,
}: Omit<Preview, "stage"> & {
  frame: ReturnType<typeof usePhotoWindow>;
  image: ImageId;
  settings: Settings;
  move: (x?: number, y?: number) => void;
}) {
  const [autoX, autoY] = focusFor(image);
  const x = settings.focalX ?? autoX,
    y = settings.focalY ?? autoY;
  const manual = settings.focalX !== undefined || settings.focalY !== undefined;
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  function point(event: PointerEvent<HTMLButtonElement>) {
    const p = relativePoint(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    move(clamp(p.x), clamp(p.y));
  }
  return (
    <div className="fve-framing">
      <div role="group" aria-label="Preview framing" className="fve-crop-devices">
        {(
          [
            ["auto", "Full"],
            ["tablet", "Tablet"],
            ["phone", "Phone"],
          ] as const
        ).map(([value, name]) => (
          <button key={value} type="button" aria-pressed={device === value} onClick={() => setDevice(value)}>
            {name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="fve-aim"
        aria-label="Choose photo focal point"
        aria-describedby="fve-aim-tip"
        style={{ width: Math.min(390, (154 * images[image].width) / images[image].height) }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
        }}
        onClick={(e) => {
          if (e.detail === 0) move(50, 50);
        }}
        onKeyDown={(e) => {
          const inc = e.shiftKey ? 10 : 1;
          const dx = e.key === "ArrowLeft" ? -inc : e.key === "ArrowRight" ? inc : 0;
          const dy = e.key === "ArrowUp" ? -inc : e.key === "ArrowDown" ? inc : 0;
          if (dx || dy) {
            e.preventDefault();
            move(clamp(x + dx), clamp(y + dy));
          }
        }}
      >
        <span className="fve-mat">
          <Picture image={image} thumbnail />
          {frame && (
            <span
              aria-hidden
              className="fve-crop"
              style={{
                width: frame.width + "%",
                height: frame.height + "%",
                left: ((100 - frame.width) * x) / 100 + "%",
                top: ((100 - frame.height) * y) / 100 + "%",
              }}
            />
          )}
        </span>
        <i aria-hidden style={{ left: x + "%", top: y + "%" }} />
      </button>
      <div className="fve-line">
        <span aria-live="polite" aria-atomic="true">
          {x}% across · {y}% down
        </span>
        <button type="button" onClick={() => move()} disabled={!manual}>
          Reset framing
        </button>
      </div>
      <p id="fve-aim-tip">
        {frame &&
          (frame.width > 99.9 && frame.height > 99.9
            ? "This width shows the full photo. "
            : frame.width > 99.9
              ? "Only the top and bottom crop at this width. "
              : "Only the sides crop at this width. ")}
        Drag or use the arrow keys to set the focus for all widths. Enter or Space centers it.
      </p>
    </div>
  );
}

function Pictures({
  image,
  replace,
  remove,
}: {
  image?: ImageId;
  replace: (id: ImageId) => void;
  remove?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [count, more] = useState(15);
  const search = query.trim().toLowerCase();
  // An asset key always finds that exact image, even if the semantic
  // shortlist grows beyond the first page of thumbnails.
  const exact = assetIds.find((id) => id.toLowerCase() === search);
  const relevant = search ? subjectImages(search) : [];
  const results = [
    ...new Set([
      ...(exact ? [exact] : []),
      ...relevant,
      ...assetIds.filter((id) =>
        (id + " " + images[id].tags + " " + images[id].alt).toLowerCase().includes(search),
      ),
    ]),
  ];
  return (
    <details className="fve-pictures" open>
      <summary>Image {image && <span>{image}</span>}</summary>
      <div>
        <input
          type="search"
          placeholder="Search the image library"
          aria-label="Search the image library"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            more(15);
          }}
        />
        <div className="fve-tiles">
          {!search && image && (
            <button
              type="button"
              aria-label={"Current image " + image}
              aria-pressed="true"
              onClick={() => setQuery(image)}
            >
              <Picture image={image} thumbnail />
              <Check size={17} />
            </button>
          )}
          {results
            .slice(0, count)
            .filter((id) => !!search || image !== id)
            .map((id) => (
              <button
                type="button"
                key={id}
                aria-label={"Use " + id + " image"}
                title={images[id].alt}
                aria-pressed={image === id}
                onClick={() => replace(id)}
              >
                <Picture image={id} thumbnail />
                {image === id && <Check size={17} />}
              </button>
            ))}
        </div>
        {!results.length && <p>No images found. Try a subject like “ocean”.</p>}
        <div className="fve-line">
          {results.length > count && (
            <button type="button" onClick={() => more(count + 24)}>
              Show more
            </button>
          )}
          {remove && (
            <button type="button" onClick={remove}>
              Remove image
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

// Accept intermediate spaces, digits and blank fields without sending
// an invalid document to the canvas. Native undo works inside the field.
export function TextField({
  design,
  target,
  update,
  title,
}: {
  design: Design;
  target: Target;
  update: Mutate;
  title: string;
}) {
  const [typing, set] = useState<string>();
  const value = copyValue(design, target);
  const long = target.field === "text" || value.length > 50;
  return (
    <label className="fve-text">
      <span>{title}</span>
      <textarea
        aria-label={title}
        rows={long ? 3 : 1}
        value={typing ?? value}
        maxLength={copyLimit(target)}
        onBlur={() => set(undefined)}
        onChange={(e) => {
          const next = e.target.value;
          set(next);
          update((d) => changeCopy(d, target, next), "field-" + JSON.stringify(target));
        }}
      />
    </label>
  );
}

export default function VisualProperties({
  stage,
  device,
  setDevice,
  design,
  targets,
  select,
  update,
  arrange,
}: Props) {
  const selection = targets[0];
  const page = selection.id === "page";
  const multiple = targets.length > 1;
  const part = multiple ? undefined : design.parts.find((p) => p.id === selection.id);
  const row = part && selection.row !== undefined ? part.items[selection.row] : undefined;
  const theme = displayTheme(design);
  const [paper, ink, accent, heading, body, texture, radius, width, spacing] = palette(theme);
  const settings = part?.settings;
  const surface = part ? sectionSurface(design, part)?.settings : undefined;
  const bg = surface?.background ?? settings?.background ?? theme.background ?? paper;
  const fg = surface?.ink ?? settings?.ink ?? theme.ink ?? ink;
  const primary = surface?.accent ?? settings?.accent ?? theme.accent ?? accent;
  const detailOptions = (["event", "bag"] as const).flatMap((feature) => {
    const choices = sources(design, feature);
    const name = feature === "event" ? "Featured event" : "Shopping bag";
    return choices.map(({ id, title }, i) => ({
      id,
      feature,
      target: choices.length > 1 ? id : undefined,
      label: choices.length > 1 ? name + " " + (i + 1) + " · " + title : name,
    }));
  });
  const limits = part && sectionLimits(design, part);
  const subject = part && (row ?? part);
  const canImage =
    part &&
    (subject?.image ||
      (!row && imagePlaces(design).some((p) => p.id === part.id && !p.group)) ||
      (row &&
        ["gallery", "products", "filmstrip", "cards", "playlist", "team", "polaroids", "collage"].includes(
          part.kind,
        )));
  const all = targets.map((t) => t.id);
  const target = { id: selection.id, row: selection.row };
  const key = all.join("/");
  const pageStyle = (patch: Partial<Theme>, name?: string) =>
    update((d) => Object.assign(d.theme, patch), name);
  const parts = (fn: (p: Part, d: Design) => void, key?: string) =>
    update((d) => {
      for (const p of d.parts) if (all.includes(p.id)) fn(p, d);
    }, key);
  const patch = (values: Partial<Settings>, group?: string) =>
    parts((p) => Object.assign(p.settings, values), group);
  const setColor = (name: Paint, value?: string) => {
    if (page) pageStyle({ [name]: value }, value && "color" + name);
    else patch({ [name]: value }, value && key + "color" + name);
  };
  const setDim = (name: Dim, value?: number) => {
    const group = value === undefined ? undefined : key + name;
    if (page) pageStyle({ [name]: value }, group);
    else patch({ [name]: value }, group);
  };
  const frame = usePhotoWindow(
    stage,
    selection.id,
    device + ":" + (part ? currentMode(design, part) : ""),
    !row && selection.field === "image" ? part?.image : undefined,
  );
  function slider(name: Dim, label: string, min: number, max: number, initial: number, step = 1) {
    const direct = page ? theme[name as "size" | "radius" | "spacing" | "width"] : settings?.[name];
    const value = direct ?? initial;
    return (
      <div className="fve-slider">
        <label>
          <span>{label}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            aria-label={label}
            disabled={
              frame &&
              ((name === "focalX" && frame.width > 99.9) || (name === "focalY" && frame.height > 99.9))
            }
            aria-describedby={name.startsWith("focal") ? "fve-aim-tip" : undefined}
            value={value}
            onChange={(e) => setDim(name, e.target.valueAsNumber)}
          />
          <output>{direct === undefined ? "Auto" : value + (name.startsWith("focal") ? "%" : "")}</output>
        </label>
        <button
          type="button"
          title={"Reset " + label}
          aria-label={"Reset " + label}
          disabled={!multiple && direct === undefined}
          onClick={() => setDim(name)}
        >
          <RotateCcw size={13} />
        </button>
      </div>
    );
  }
  const align = (mobile: boolean) => {
    const name = mobile ? "mobilealign" : "align";
    const value = (page ? theme : settings)?.[name];
    return (
      <div className="fve-align" role="group" aria-label={mobile ? "Phone alignment" : "Alignment"}>
        <span>{mobile ? "On phones" : "Alignment"}</span>
        {(
          [
            ["auto", null],
            ["left", AlignLeft],
            ["center", AlignCenter],
            ["right", AlignRight],
          ] as const
        ).map(([choice, Icon]) => (
          <button
            type="button"
            key={choice}
            aria-label={(mobile ? "Phone align " : "Align ") + choice}
            title={choice}
            aria-pressed={(value ?? "auto") === choice}
            onClick={() => {
              const next = choice === "auto" ? undefined : choice;
              if (page) pageStyle({ [name]: next });
              else patch({ [name]: next });
            }}
          >
            {Icon ? <Icon size={15} /> : "Auto"}
          </button>
        ))}
      </div>
    );
  };
  const currentImage = subject?.image;
  const items = part?.items ?? [];
  const titleTarget: Target = {
    ...target,
    field: part?.kind === "navbar" && part.title === "Home" ? "name" : "title",
  };
  const textTarget: Target = { ...target, field: "text" };
  return (
    <>
      {page && (
        <section>
          <TextField
            design={design}
            update={update}
            target={{ id: "page", field: "name" }}
            title="Site name"
          />
          <label>
            Theme
            <select
              aria-label="Visual theme"
              value={theme.style}
              onChange={(e) => {
                const style = e.target.value as Theme["style"];
                update((d) => {
                  const { align, mobilealign, motion, width, spacing, size } = d.theme;
                  d.theme = { style, align, mobilealign, motion, width, spacing, size };
                });
              }}
            >
              {styles.map((id) => (
                <option value={id} key={id}>
                  {styleNames[id]}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}
      {part && limits && (
        <>
          <section>
            <div className="fve-actions">
              {(
                [
                  ["up", "Move up", ArrowUp],
                  ["down", "Move down", ArrowDown],
                  ["duplicate", "Duplicate", CopyPlus],
                  ["remove", "Delete", Trash2],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={label + " section"}
                  title={label + " section"}
                  onClick={() => arrange(part.id, key)}
                  disabled={limits[key]}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
            {modesFor(part.kind).length > 1 && (
              <label>
                Layout
                <select
                  aria-label="Layout"
                  value={currentMode(design, part)}
                  onChange={(e) =>
                    parts((p, d) => {
                      setMode(d, p, e.target.value);
                    })
                  }
                >
                  {modesFor(part.kind).map((m) => (
                    <option key={m} value={m} disabled={!canShow(design, part, m)}>
                      {modeLabel(m, part.kind)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {["hero", "button", "navbar", "sidebar"].includes(part.kind) && (
              <label>
                Icon
                <select
                  value={part.settings.icon ?? ""}
                  onChange={(e) => patch({ icon: (e.target.value || undefined) as Settings["icon"] })}
                >
                  <option value="">Automatic</option>
                  {sectionIcons.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon[0].toUpperCase() + icon.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {part.kind === "sidebar" && (
              <label>
                Position
                <select
                  value={part.settings.side ?? "left"}
                  onChange={(e) => patch({ side: e.target.value as Settings["side"] })}
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>
            )}
            {["navbar", "sidebar"].includes(part.kind) && (
              <label>
                On scroll
                <select
                  value={part.settings.sticky ? "stay" : "scroll"}
                  onChange={(e) => patch({ sticky: e.target.value === "stay" })}
                >
                  <option value="scroll">Scroll with page</option>
                  <option value="stay">Stay visible</option>
                </select>
              </label>
            )}
            {part.kind === "hero" && detailOptions.length > 0 && (
              <label>
                Live detail
                <select
                  aria-label="Hero live detail"
                  value={featureSource(design, part.settings.feature)?.id ?? ""}
                  onChange={(event) => {
                    const choice = detailOptions.find((item) => item.id === event.target.value);
                    patch({ feature: choice?.feature, featureTarget: choice?.target });
                  }}
                >
                  <option value="">None</option>
                  {detailOptions.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {items.length > 0 && (
              <label>
                Content
                <select
                  aria-label="Edit content"
                  value={row ? String(selection.row) : "section"}
                  onChange={(e) =>
                    select({
                      id: part.id,
                      row: e.target.value === "section" ? undefined : Number(e.target.value),
                    })
                  }
                >
                  <option value="section">Section</option>
                  {items.map((item, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {item.title.slice(0, 38)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {part.kind === "histogram" && slider("bins", "Bins", 1, 20, 5)}
          </section>
          {selection.field === "image" &&
            !row &&
            currentImage &&
            ["hero", "article", "image"].includes(part.kind) &&
            !images[currentImage].src.endsWith(".svg") && (
              <details open>
                <summary>Photo framing</summary>
                <div>
                  <Framing
                    device={device}
                    setDevice={setDevice}
                    frame={frame}
                    image={currentImage}
                    settings={part.settings}
                    move={(x, y) =>
                      patch({ focalX: x, focalY: y }, x === undefined ? undefined : key + "framing")
                    }
                  />
                  {slider("focalX", "Horizontal", 0, 100, focusFor(currentImage)[0])}
                  {slider("focalY", "Vertical", 0, 100, focusFor(currentImage)[1])}
                </div>
              </details>
            )}
          {canImage && selection.field === "image" && (
            <Pictures
              image={currentImage}
              replace={(id) => update((d) => changeCopy(d, { ...target, field: "image" }, id))}
              remove={
                currentImage && part.kind !== "image"
                  ? () => update((d) => changeCopy(d, { ...target, field: "image" }, ""))
                  : undefined
              }
            />
          )}
          <details open={selection.field !== "image"}>
            <summary>{row ? "Item text" : "Text"}</summary>
            <div>
              <TextField
                design={design}
                target={titleTarget}
                title={row ? "Item title" : titleTarget.field === "name" ? "Brand name" : "Title"}
                update={update}
              />
              {(subject?.text !== undefined ||
                (!row && !["navbar", "sidebar", "dashboard"].includes(part.kind))) && (
                <TextField design={design} target={textTarget} title="Description" update={update} />
              )}
              {row &&
                ["tag", "meta"].map((field) => {
                  const name = field as "meta" | "tag";
                  return (
                    row[name] !== undefined && (
                      <TextField
                        key={name}
                        design={design}
                        target={{ ...target, field: name }}
                        title={field === "tag" ? "Category" : "Value"}
                        update={update}
                      />
                    )
                  );
                })}
              {!row && !["navbar", "sidebar", "footer"].includes(part.kind) && (
                <TextField
                  design={design}
                  target={{ id: part.id, field: "label" }}
                  title={part.kind === "hero" ? "Eyebrow" : "Navigation label"}
                  update={update}
                />
              )}
            </div>
          </details>
          {canImage && selection.field !== "image" && (
            <section>
              <button
                type="button"
                className="fve-choose"
                aria-label={currentImage ? "Replace image" : "Choose image"}
                onClick={() => select({ ...target, field: "image" })}
              >
                {currentImage ? <Picture image={currentImage} thumbnail /> : <ImageIcon size={18} />}
                {currentImage ? "Replace image" : "Choose image"}
              </button>
            </section>
          )}
        </>
      )}
      <details open>
        <summary>Colors{multiple && " · " + targets.length + " sections"}</summary>
        <div>
          {(["background", "ink", "accent", ...(page ? ["headingColor" as const] : [])] as const).map(
            (name) => (
              <Color
                key={name}
                name={name}
                value={
                  { background: bg, ink: fg, accent: primary, headingColor: theme.headingColor ?? fg }[name]
                }
                change={(value) => setColor(name, value)}
                reset={
                  multiple || (page ? theme[name] : settings?.[name as "ink" | "accent" | "background"])
                    ? () => setColor(name)
                    : undefined
                }
              />
            ),
          )}
          {!multiple && part?.kind !== "button" && contrast(bg, primary) < 3 && (
            <p>
              Accent appears as {visibleAccent(bg, visible(bg, fg), primary)} for contrast. Your original
              swatch is saved.
            </p>
          )}
          {page && (
            <button
              className="fve-choose"
              type="button"
              onClick={() =>
                update((d) => {
                  delete d.theme.headingColor;
                  d.theme = remixColors(d.theme);
                })
              }
            >
              <Shuffle size={15} /> Remix colors
            </button>
          )}
          {!multiple && (
            <p className="fve-contrast">
              <Check size={13} />
              {contrast(bg, visible(bg, fg)).toFixed(1)}∶1 text contrast
              {visible(bg, fg) !== fg ? " · adjusted for readability" : ""}
            </p>
          )}
        </div>
      </details>
      <details open>
        <summary>Typography</summary>
        <div>
          {(page ? (["heading", "body"] as const) : (["font"] as const)).map((name) => {
            const current = name === "font" ? settings?.font : theme[name];
            return (
              <label key={name}>
                {name === "font" ? "Typeface" : name === "heading" ? "Headings" : "Body"}
                <select
                  style={{ fontFamily: faces[current ?? (name === "body" ? body : heading)] }}
                  aria-label={
                    name === "font" ? "Typeface" : name === "heading" ? "Heading font" : "Body font"
                  }
                  value={current ?? ""}
                  onChange={(e) => {
                    const value = e.target.value || undefined;
                    if (page) pageStyle({ [name]: value });
                    else patch({ [name]: value });
                  }}
                >
                  <option value="">From theme</option>
                  {fonts.map((f) => (
                    <option key={f} value={f} style={{ fontFamily: faces[f] }}>
                      {faces[f].split(",")[0].replaceAll('"', "").replace(" Variable", "")}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          {slider(
            "size",
            page ? "Body size" : "Title size",
            12,
            page ? 32 : 160,
            page ? 16 : part?.kind === "hero" ? 64 : 36,
          )}
          {align(false)}
          {align(true)}
        </div>
      </details>
      <details open>
        <summary>Size & spacing</summary>
        <div>
          {slider("spacing", "Spacing", 0, 144, theme.spacing ?? spacing)}
          {slider("radius", "Corners", 0, 64, theme.radius ?? radius)}
          {slider("width", "Width", page ? 320 : 120, page ? 2200 : 2000, theme.width ?? width, 10)}
          {part &&
            ["hero", "image", "button", "article", "navbar", "sidebar"].includes(part.kind) &&
            slider("height", "Height", 44, 960, 420)}
          {part &&
            ["cards", "gallery", "products", "team", "features", "reviews", "stats", "jobs"].includes(
              part.kind,
            ) && (
              <>
                {slider("columns", "Columns", 1, 6, 3)}
                {slider("mobile", "Mobile", 1, 2, 1)}
              </>
            )}
          {part && ["hero", "article", "image", "gallery", "cards", "products"].includes(part.kind) && (
            <label>
              Crop
              <select
                value={settings?.crop ?? ""}
                onChange={(e) => patch({ crop: (e.target.value || undefined) as Settings["crop"] })}
              >
                <option value="">Auto</option>
                <option value="wide">Wide</option>
                <option value="square">Square</option>
                <option value="portrait">Portrait</option>
                <option value="original">Original</option>
              </select>
            </label>
          )}
          {page && (
            <label>
              Pattern
              <select
                value={theme.pattern ?? texture}
                onChange={(e) => pageStyle({ pattern: e.target.value as Theme["pattern"] })}
              >
                {patterns.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </details>
    </>
  );
}
