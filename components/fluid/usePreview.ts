import { useEffect, useState } from "react";
import { filteredView, workspaceRequest, workspaceScope } from "@/lib/fluid/workspace";
import { displayTheme } from "@/lib/fluid/directions";
import type { Design } from "@/lib/fluid/design";
import type { Suggestion } from "@/lib/fluid/suggestions";
import { warmTheme } from "./session";

type Sample = { source: Design | null; prompt: string; focus: string; design: Design };

// Limit speculative edits to reversible presentation changes. A command
// may only run here if no section was added, removed, replaced or reordered.
const visualCommands = [
  /^(?:Use the .+ (?:theme|palette)|Start with the .+ example|Try another (?:theme|palette))$/i,
  /^(?:Make the .+ variant [a-z]+|(?:Make the|Try another) hero layout(?: [a-z]+){0,3})$/i,
  /^(?:Switch to|Use|Change to|Show in|Try) (?:a |the )?[a-z]+(?: [a-z]+){0,2} (?:view|mode|layout)$/i,
  /^(?:show|see|focus on)(?: me)? (?:only )?(?:one|1) task(?: at a time)?$/i,
  /^(?:show|switch|turn|change|display|view|put|make|use) [a-z ]{0,64}?(?:list|calendar|board|kanban|focus|table|timeline)(?: view| mode)?$/i,
  /^(?:Add a priority field|(?:Group|Chart|Sort) tasks by .{1,36})$/i,
  /^(?:Show team workload|Chart tasks by day|Show progress by status|Hide workload chart)$/i,
  /^(?:Make (?:it|the page)|Use a) (?:compact|roomy|comfortable)(?: layout)?$/i,
  /^Make (?:it|this|the page|the text) (?:easier to read|more readable)$/i,
  /^(?:Make the text )?(?:bigger|larger|smaller)(?: text)?$/i,
];

export function usePreview(option: Suggestion | undefined, source: Design | null, focus: string, typed = "") {
  // Never unmount a widget under a visitor's unfinished form when previewing.
  const text = option?.text ?? (source ? typed.trim() : "");
  const prompt =
    text &&
    text.length <= 155 &&
    (visualCommands.some((pattern) => pattern.test(text)) ||
      (source?.parts.some(part=>part.kind==="crm") &&
        /^(?:build|plan|adapt|customize|i am|switch|show|group|sort|calculate|chart|track|plot|add|set|hide|turn|make|change|use|view|create|forecast|display|give|flag|highlight|pin|reset|put|move|remove) /i.test(text)) ||
      (source?.parts.some((part) => part.kind === "workspace") &&
        (workspaceRequest(text) || workspaceScope(text) || filteredView(text)))) &&
    !/[,;\n]|\bthen\b/i.test(text)
      ? text
      : "";
  const [sample, setSample] = useState<Sample | null>(null);
  useEffect(() => {
    if (!prompt) return;
    let live = true;
    void import("./quick")
      .then(({ visualPreview }) => {
        if (!live) return;
        const design = visualPreview(prompt, source, focus);
        if (
          design &&
          (!source ||
            (source.parts.length===1&&source.parts[0].kind==="crm"&&design.parts.length>1&&design.parts.some(p=>p.id===source.parts[0].id&&p.kind==="crm"))||
            (design.parts.length === source.parts.length &&
              design.parts.every((p, i) => p.id === source.parts[i].id && p.kind === source.parts[i].kind)))
        ) {
          void warmTheme(displayTheme(design));
          setSample({ source, prompt, focus, design });
        }
      })
      .catch(() => {
        /* A missing preview never prevents manual completion. */
      });
    return () => {
      live = false;
    };
  }, [prompt, source, focus]);
  return sample && sample.prompt === prompt && sample.source === source && sample.focus === focus
    ? sample.design
    : null;
}
