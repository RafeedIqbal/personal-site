import type { Design, Part, Theme, Font } from "../design.ts";
import type { Sales } from "./schema.ts";
import { roleChanges } from "./roles.ts";

type Look = {
  name: string;
  detail: string;
  background: string;
  ink: string;
  accent: string;
  heading: Font;
  body: Font;
  radius: number;
  density: "compact" | "roomy" | undefined;
  navigation: "left" | "right" | "top";
  rail?: "ink";
  surface?: "layered" | "lined";
};
export const workspaceLooks: Look[] = [
  {
    name: "Relay",
    detail: "Indigo · Light workspace",
    background: "#ffffff",
    ink: "#1b2132",
    accent: "#4944db",
    heading: "sans",
    body: "sans",
    radius: 12,
    navigation: "left",
    density: undefined,
  },
  {
    name: "Slate",
    detail: "Graphite · Compact rows",
    background: "#17181d",
    ink: "#f1f2f5",
    accent: "#a395ff",
    heading: "sans",
    body: "system",
    radius: 8,
    navigation: "left",
    surface: "layered",
    density: "compact",
  },
  {
    name: "Grove",
    detail: "Pine · Dark sidebar",
    background: "#f6f8f5",
    ink: "#112f2b",
    accent: "#027763",
    heading: "outfit",
    body: "sans",
    radius: 15,
    navigation: "left",
    rail: "ink",
    surface: "layered",
    density: undefined,
  },
  {
    name: "Ledger",
    detail: "Paper · Editorial headings",
    background: "#fcfaf4",
    ink: "#332a24",
    accent: "#ae461d",
    heading: "news",
    body: "sans",
    radius: 3,
    navigation: "top",
    surface: "lined",
    density: "roomy",
  },
  {
    name: "Harbor",
    detail: "Blue · Navigation on top",
    background: "#f3f7fc",
    ink: "#122e52",
    accent: "#0565d6",
    heading: "grotesk",
    body: "system",
    radius: 9,
    navigation: "top",
    surface: "layered",
    density: undefined,
  },
  {
    name: "Carbon",
    detail: "Lime · Compact numbers",
    background: "#101811",
    ink: "#ecf6ed",
    accent: "#bceb59",
    heading: "grotesk",
    body: "sans",
    radius: 4,
    navigation: "right",
    surface: "lined",
    density: "compact",
  },
  {
    name: "Plum",
    detail: "Mulberry · Soft panels",
    background: "#291e31",
    ink: "#fff8fc",
    accent: "#f3a8da",
    heading: "serif",
    body: "outfit",
    radius: 18,
    navigation: "left",
    surface: "layered",
    density: "roomy",
  },
  {
    name: "Lilac",
    detail: "Violet · Right sidebar",
    background: "#f7f6fe",
    ink: "#2e224e",
    accent: "#7943d5",
    heading: "outfit",
    body: "sans",
    radius: 17,
    navigation: "right",
    surface: "layered",
    density: undefined,
  },
];

export const workspaceExamples = [
  ...roleChanges.map((role) => ({
    name: role.title,
    prompt: role.phrase,
    detail: role.detail,
    group: "Workflows",
  })),
  { name: "Live funnel", prompt: "Pin the sales funnel", detail: "Inspect open stages", group: "Workflows" },
  ...workspaceLooks.map((look) => ({
    name: look.name,
    prompt: "Use the " + look.name + " workspace style",
    detail: look.detail,
    group: "Workspace styles",
  })),
];

export function appearance(design: Design, part: Part, words: string) {
  const text = words
    .toLowerCase()
    .trim()
    .replace(/^(?:please|can you|could you) /, "");
  if (/^(?:change|switch|vary|update) (?:the |my |our )?(?:font|fonts|typography|typeface)$/.test(text)) {
    const next = (part.settings.font ?? design.theme.heading) === "outfit" ? "news" : "outfit";
    if (design.parts.length === 1) {
      Object.assign(design.theme, { heading: next, body: next === "news" ? "system" : "outfit" });
      delete part.settings.font;
    } else part.settings.font = next;
    return true;
  }
  const named =
    /^(?:(?:use|apply|switch to|try) )?(?:the )?([a-z]+)(?: (?:crm|app|workspace))?(?: look| theme| style)?$/.exec(
      text,
    );
  const similar =
    /^(?:(?:make|style) (?:it|the app|the crm) (?:look |feel )?(?:like |more )?|use (?:a )?)(?:a |the )?(linear|salesforce|hubspot|modern|minimal|minimalist|clean)(?: look| theme| design| style)?$/.exec(
      text,
    );
  const name =
    named?.[1] ??
    (similar?.[1] === "linear"
      ? "slate"
      : similar?.[1] === "salesforce" || similar?.[1] === "hubspot"
        ? "harbor"
        : similar
          ? "grove"
          : undefined);
  const look = name && workspaceLooks.find((l) => l.name.toLowerCase() === name);
  const patch = (changes: Partial<Sales>) => {
    part.settings.sales = { ...part.settings.sales, ...changes };
    return true;
  };
  if (look) {
    const { heading, body, background, ink, accent, radius, navigation, rail, surface, density } = look;
    const theme: Theme = {
      ...design.theme,
      background,
      ink,
      accent: similar?.[1] === "hubspot" ? "#d65728" : accent,
      radius,
      heading,
      body,
      style: "studio",
      pattern: "plain",
    };
    delete theme.headingColor;
    if (design.parts.length === 1) {
      design.theme = theme;
      delete part.settings.background;
      delete part.settings.ink;
      delete part.settings.accent;
      delete part.settings.font;
    } else Object.assign(part.settings, { background, ink, accent, font: body });
    part.settings.density = density;
    return patch({ navigation, rail, surface, sidebar: true });
  }
  const position =
    /^(?:(?:move|bring|put|switch|set|show|place|use) )?(?:a |the |my )?(?:menu|side ?bar|navigation|nav|nav bar|navbar) (?:over )?(?:(?:on|to|at|along) )?(?:the )?(right|left|top)(?: side| edge| instead)?$/.exec(
      text,
    ) ??
    /^(?:add |show |try |use |give me )?(?:a |the )?(right|left|top)[ -](?:hand |aligned )?(?:menu|navigation|navbar|sidebar|nav bar|nav)$/.exec(
      text,
    );
  if (position) return patch({ navigation: position[1] as Sales["navigation"], sidebar: true });
  const tone =
    /^(?:(?:make|change|turn|set) (?:the |my )?side ?bar (?:to )?(dark|light|normal|match)|(?:use |give me )?(?:a )?(dark|light) side ?bar)$/.exec(
      text,
    );
  if (tone)
    return patch({
      rail: (tone[1] ?? tone[2]) === "dark" ? "ink" : (tone[1] ?? tone[2]) === "light" ? "light" : undefined,
    });
  return false;
}
