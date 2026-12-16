import type { Metadata } from "next";
import Editor from "@/components/fluid/Editor";
import { readDesign } from "@/lib/fluid/design";
import { prompts } from "@/lib/fluid/report/builders";
import snapshot from "@/lib/fluid/report/club.json";

const title = "North Loop · Fluid";
const description =
  "Save a ride and try two edits on an interactive example from Fluid’s website builder comparison.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/fluid/demo/club" },
  openGraph: { title, description, url: "/fluid/demo/club", type: "website", images: [] },
  twitter: { title, description, card: "summary", images: [] },
};

// A later, untimed version of the public brief. The fixed example opens
// without a provider or a database and uses the same editor as any design.
export default function ClubDemo() {
  const design = readDesign(snapshot);
  if (!design) throw new Error("Invalid club example");
  return (
    <Editor
      demo={{
        id: "club-v1",
        design,
        focus: "page",
        description: prompts[0],
        suggestions: [
          { label: "Change headline", text: prompts[1] },
          { label: "Add histogram", text: prompts[2] },
        ],
      }}
    />
  );
}
