import { isAddition, additions } from "@/lib/fluid/sets/index";
import { createContext, useContext, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { elements, isExtra } from "@/lib/fluid/elements";
import type { Part } from "@/lib/fluid/design";
import type { Props } from "./common";

// Keep one resource per collection. Both the prompt preloader and the
// renderer read the same settled component, so a warmed collection can
// paint in the first frame. Loading one group never replaces another.
function collection(load: () => Promise<{ default: ComponentType<Props> }>) {
  const listeners = new Set<() => void>();
  let current: { default: ComponentType<Props> } | "failed" | undefined;
  let pending: Promise<void> | undefined;
  const notify = () => listeners.forEach((listener) => listener());
  function warm() {
    pending ??= load()
      .then(
        (module) => {
          current = module;
        },
        () => {
          current = "failed";
        },
      )
      .then(notify);
    return pending;
  }
  return {
    warm,
    read: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      void warm();
      return () => {
        listeners.delete(listener);
      };
    },
    retry() {
      pending = undefined;
      current = undefined;
      void warm();
      notify();
    },
  };
}
const loading = () => undefined;
const groups = {
  sales: collection(() => import("../sales/SalesApp")),
  time: collection(() => import("../sets/Time")),
  interface: collection(() => import("../sets/Interface")),
  optics: collection(() => import("../sets/Optics")),
  letters: collection(() => import("../sets/Letters")),
  retail: collection(() => import("../sets/Retail")),
  stories: collection(() => import("../sets/Stories")),
  community: collection(() => import("../sets/Community")),
  travel: collection(() => import("../sets/Travel")),
  plots: collection(() => import("../sets/Plots")),
  playroom: collection(() => import("../sets/Playroom")),
  lab: collection(() => import("../sets/Lab")),
  sound: collection(() => import("../sets/Sound")),
  visual: collection(() => import("./Visual")),
  shop: collection(() => import("./Shop")),
  people: collection(() => import("./People")),
  charts: collection(() => import("./Charts")),
  tools: collection(() => import("./Tools")),
  play: collection(() => import("./Play")),
  print: collection(() => import("./Print")),
};
export function warmWidgets(parts: Pick<Part, "kind">[]) {
  const keys = new Set(parts.flatMap((p) => (isExtra(p.kind) ? [elements[p.kind].group] : [])));
  return Promise.allSettled([...keys].map((key) => groups[key].warm()));
}

function Loaded({ group, props }: { group: keyof typeof groups; props: Props }) {
  const resource = groups[group];
  const loaded = useSyncExternalStore(resource.subscribe, resource.read, loading);
  if (!loaded) return <div className="fx-placeholder" aria-label="Loading section" role="progressbar" />;
  if (loaded === "failed")
    return (
      <div role="status">
        This section couldn’t load.{" "}
        <button type="button" className="fa-key" onClick={resource.retry}>
          Try again
        </button>
      </div>
    );
  return <loaded.default {...props} />;
}

export const FirstWidget = createContext<{kind: Part["kind"]; render: (props: Props) => ReactNode} | null>(null);

export default function Extra(props: Props) {
  const initial = useContext(FirstWidget);
  const { kind } = props.part;
  if (!isExtra(kind)) return null;
  const group = elements[kind].group;
  return (
    <div
      className="fx"
      data-set={group}
      data-mode={props.part.settings.variant ?? (isAddition(kind) ? additions[kind].modes[0] : undefined)}
    >
      {initial?.kind === kind ? initial.render(props) : <Loaded group={group} props={props} />}
    </div>
  );
}
