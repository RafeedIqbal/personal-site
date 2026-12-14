import dynamic from "next/dynamic";
import { elements, isExtra } from "@/lib/fluid/elements";
import type { Part } from "@/lib/fluid/design";
import type { Props } from "./common";

const load = {
  visual: () => import("./Visual"),
  shop: () => import("./Shop"),
  people: () => import("./People"),
  charts: () => import("./Charts"),
  tools: () => import("./Tools"),
  play: () => import("./Play"),
  print: () => import("./Print"),
};
export function warmWidgets(parts: Pick<Part, "kind">[]) {
  const groups = new Set(parts.flatMap((p) => (isExtra(p.kind) ? [elements[p.kind].group] : [])));
  return Promise.allSettled([...groups].map((key) => load[key]()));
}
function Placeholder() {
  return <div className="fx-placeholder" aria-label="Loading section" role="progressbar" />;
}
const blocks = {
  visual: dynamic<Props>(load.visual, { ssr: false, loading: Placeholder }),
  shop: dynamic<Props>(load.shop, { ssr: false, loading: Placeholder }),
  people: dynamic<Props>(load.people, { ssr: false, loading: Placeholder }),
  charts: dynamic<Props>(load.charts, { ssr: false, loading: Placeholder }),
  tools: dynamic<Props>(load.tools, { ssr: false, loading: Placeholder }),
  play: dynamic<Props>(load.play, { ssr: false, loading: Placeholder }),
  print: dynamic<Props>(load.print, { ssr: false, loading: Placeholder }),
};
export default function Extra(props: Props) {
  const { kind } = props.part;
  if (!isExtra(kind)) return null;
  const Block = blocks[elements[kind].group];
  return (
    <div className="fx">
      <Block {...props} />
    </div>
  );
}
