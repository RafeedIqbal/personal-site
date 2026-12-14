import { useEffect, useState } from "react";
import type { Design } from "@/lib/fluid/design";
import type { Suggestion } from "@/lib/fluid/suggestions";
import { warmTheme } from "./session";

type Sample = { source: Design | null; prompt: string; focus: string; design: Design };

export function usePreview(option: Suggestion | undefined, source: Design | null, focus: string) {
  // Never unmount a widget under a visitor's unfinished form when previewing.
  const prompt =
    option &&
    /^(?:Use the .+ (?:theme|palette)|Start with the .+ example|(?:Make the|Try another) hero layout(?: [a-z]+)?|Try another (?:theme|palette))$/i.test(
      option.text,
    ) &&
    !/[,;\n]|\bthen\b/i.test(option.text)
      ? option.text
      : "";
  const [sample, setSample] = useState<Sample | null>(null);
  useEffect(() => {
    if (!prompt) return;
    let live = true;
    void import("./quick")
      .then(({ visualPreview }) => {
        if (!live) return;
        const design = visualPreview(prompt, source, focus);
        if (design) {
          void warmTheme(design.theme);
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
