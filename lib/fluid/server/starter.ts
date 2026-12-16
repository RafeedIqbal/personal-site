import { starterStyle } from "../alignment.ts";
import { modesFor } from "../modes.ts";
import { isAddition } from "../sets/index.ts";
import { toolsFor, wantsApp } from "./applications.ts";
import { insert, start } from "../catalog.ts";
import { taskScopeHint } from "../workspace.ts";
import type { Design, Kind, Part } from "../design.ts";
import { namedDirection } from "./brief.ts";
import { detectStyle, mentions } from "../edits.ts";

// A quoted or explicitly named site is content, even when the name sounds
// like a palette or a component. A request to name a button is unrelated.
export function starterBrief(prompt: string) {
  const match =
    /\b(?:(?:call|name) (?:it|(?:the|this) (?:app|site|website|project))|(?:app|workspace|tool|studio|website|site|shop|portfolio|page) (?:named|called))\s+(?:"([^"\n]{1,90})"|“([^”\n]{1,90})”|([^,;.!?\n]{1,90}?)(?=\s+(?:with|featuring|that|for|where|in (?:a|an|the)|and (?:add|include|show|make|use))\s|[,;.!?\n]|$))/i.exec(
      prompt,
    );
  if (!match) return { subject: prompt };
  const name = (match[1] ?? match[2] ?? match[3]).trim();
  if (!name || name.split(/\s+/).length > 12 || /[<>]|:\/\//.test(name)) return { subject: prompt };
  // Leave the subject noun (studio, site, etc.) for the intent matcher.
  const subject = prompt.replace(match[0], match[0].replace(/\b(?:named|called|name|call)\b.*/i, ""));
  return { subject, name };
}
export function nameStarter(design: Design, name?: string) {
  if (!name) return design;
  for (const part of design.parts) {
    if (
      part.kind === "hero" ||
      (part.title === design.name && (["navbar", "footer"].includes(part.kind) || part === design.parts[0]))
    )
      part.title = name;
  }
  design.name = name;
  return design;
}

// Match neighborhood projects separately from businesses that happen to
// be in a neighborhood. Retro styling needn't imply a music or fan site.
export function communityExample(text: string) {
  if (
    !/\b(?:(?:neighbou?rhood|residents?'?|community) (?:web ?site|homepage|directory|portal|message board|event guide)|(?:web ?site|portal|directory) for (?:my |the |our |a )?(?:local )?(?:neighbou?rhood|neighbou?rs|residents)\b)/i.test(
      text,
    )
  )
    return;
  const page = start("On Our Block", namedDirection(text) ?? detectStyle(text) ?? "cork");
  const wanted = new Set(mentions(text).map((m) => m.kind));
  insert(page, "navbar");
  if (wanted.has("sidebar")) insert(page, "sidebar");
  insert(page, "hero", {
    title: page.name,
    image: "city",
    text: "Find a place to meet, see what’s happening this weekend and leave a note for a neighbor.",
  });
  if (!wanted.has("directory") && !wanted.has("schedule")) insert(page, "bulletin");
  if (wanted.has("directory") || /\b(?:services|resources|places)\b/.test(text))
    insert(page, "directory", {
      title: "Places on the block",
      label: "Directory",
      items: [
        {
          title: "Corner library",
          text: "Community room and a free puzzle exchange.",
          tag: "Meet",
          meta: "Market Square",
        },
        {
          title: "Repair café",
          text: "Bring a broken lamp or a bike that needs a tune-up.",
          tag: "Help",
          meta: "Tram depot",
        },
        {
          title: "Allotment shed",
          text: "Borrow garden tools or swap seeds with a neighbor.",
          tag: "Help",
          meta: "West gardens",
        },
        {
          title: "Bandstand",
          text: "Outdoor concerts and a picnic lawn by the water.",
          tag: "Meet",
          meta: "Riverwalk",
        },
      ],
    });
  if (wanted.has("schedule") || /\b(?:events?|what.s on)\b/.test(text))
    insert(page, "schedule", {
      title: "This weekend",
      label: "Events",
      items: [
        { title: "Seed exchange", text: "Allotment shed", tag: "Saturday", meta: "10 am" },
        { title: "Fix it together", text: "Repair café", tag: "Saturday", meta: "2 pm" },
        { title: "Puzzle swap", text: "Corner library", tag: "Sunday", meta: "11 am" },
        { title: "Brass in the park", text: "Bandstand", tag: "Sunday", meta: "4 pm" },
      ],
    });
  if (wanted.has("guestbook")) insert(page, "guestbook", { title: "Say hello", label: "Guestbook" });
  else if (!wanted.has("forum") && !page.parts.some((p) => p.kind === "bulletin")) insert(page, "bulletin");
  for (const kind of wanted)
    if (!page.parts.some((p) => p.kind === kind) && page.parts.length < 12) insert(page, kind);
  insert(page, "footer", { title: page.name });
  return page;
}

// A task calendar, hour estimate or workload chart is normally another
// view of these rows. Keep explicit requests for separate tools intact.
export function belongsToWorkspace(kind: Kind, text: string) {
  if (/\b(?:independent|standalone|separate)\b/.test(text)) return false;
  if (kind === "weekly") return /\bweekly (?:task )?(?:calendar|view|agenda)\b/.test(text);
  if (kind === "hours") return !/\b(?:opening|office|business|store) hours\b/.test(text);
  if (kind === "dashboard") return !/\b(?:with|include|add|and) (?:a )?dashboard\b/.test(text);
  return ["tasks", "calendar", "board", "team", "cards"].includes(kind);
}

function taskStarter(part: Part, text: string) {
  const s = part.settings;
  if (
    /\b(?:on|as|in|with) (?:a |the )?(?:compact |weekly )*(?:calendar|timeline)\b|\bcalendar view\b/.test(
      text,
    )
  )
    s.variant = "calendar";
  if (/\b(?:as|in) (?:a |the )?(?:compact |task )?list\b/.test(text)) s.variant = "list";
  if (/\bone (?:task|thing) at a time\b/.test(text)) s.variant = "focus";
  const scope = taskScopeHint(text);
  if (scope) s.scope = scope;
  if (
    /\b(?:time estimates?|estimated hours?|billable hours|track hours|hours? (?:by|per|for each)|hours? (?:chart|field|column))\b/.test(
      text,
    )
  )
    s.measure = "hours";
  else if (/\b(?:story|task) points?\b/.test(text)) s.measure = "points";
  else if (/\b(?:task costs?|costs? (?:by|per|for each))\b/.test(text)) s.measure = "cost";
  const group =
    /\b(?:by|per|for each) (?:the )?(owner|person|assignee|team member|day|date|weekday|status|stage)\b/.exec(
      text,
    );
  const by =
    group && /day|date/.test(group[1]) ? "day" : group && /status|stage/.test(group[1]) ? "status" : "owner";
  if (/\b(?:workload|chart|breakdown|graph|totals?)\b/.test(text) || (group && s.measure)) s.breakdown = by;
  if (group && /\b(?:group(?:ed)?|columns?|lanes?)\b/.test(text)) {
    if (by === "day") s.variant = "calendar";
    else s.grouping = by;
  }
}

// Offline briefs use the same intent hints as the remote planner. Keep the
// primary activity first and avoid inventing unrelated marketing sections.
export function applicationExample(text: string) {
  if (!wantsApp(text)) return;
  const suggested = toolsFor(text).kinds;
  const requested = [...new Set(mentions(text).map((m) => m.kind))];
  const explicit = requested.find(
    (kind) => isAddition(kind) && !(suggested[0] === "workspace" && ["weekly", "daybook"].includes(kind)),
  );
  const lead = explicit ?? suggested[0];
  if (!lead) return;
  const explicitStyle = /\b(?:dark|midnight|light|retro|90s|pastel|monochrome|brutalist|minimal)\b/.test(text)
    ? detectStyle(text)
    : /\bspace.themed\b/.test(text)
      ? "space"
      : undefined;
  const style = namedDirection(text) ?? explicitStyle ?? starterStyle(lead);
  const page = start("Untitled", style);
  const primary = insert(page, lead);
  page.name = primary.title;
  const modes = modesFor(lead);
  const requestedMode = modes.find((mode) => text.includes(mode + " view") || text.includes(mode + " mode"));
  if (requestedMode) primary.settings.variant = requestedMode;
  if (lead === "workspace") taskStarter(primary, text);
  if (lead === "weekly" && /\bmeal/.test(text)) {
    page.name = primary.title = "Meals this week";
    primary.items = [
      "Lemon orzo",
      "Rice and vegetables",
      "Baked potatoes",
      "Chickpea salad",
      "Noodle soup",
      "Tomato flatbread",
      "Mushroom stew",
    ].map((title, i) => ({
      title,
      tag: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
      meta: "Dinner",
    }));
  }
  if (/\bcompact\b/.test(text)) primary.settings.density = "compact";
  if (/\b(?:different|several|multiple|various) instruments\b/.test(text) && lead === "drumkit") {
    page.name = "Studio session";
    insert(page, "harp");
    insert(page, "theremin");
  }
  const additions = requested.filter(
    (kind) =>
      kind !== lead &&
      !(
        kind === "dashboard" &&
        lead !== "dashboard" &&
        !/\b(?:with|and|include) (?:a )?dashboard/.test(text)
      ) &&
      !(lead === "workspace" && belongsToWorkspace(kind, text)) &&
      (["navbar", "sidebar", "footer", "hero"].includes(kind) ||
        isAddition(kind) ||
        suggested.includes(kind)),
  );
  for (const kind of additions.slice(0, 6)) insert(page, kind);
  if (lead === "products" && /\bcheckout\b/.test(text) && !page.parts.some((p) => p.kind === "checkout"))
    insert(page, "checkout");
  return page;
}
