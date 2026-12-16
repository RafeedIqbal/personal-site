import type { Metadata } from "next";
import LiveDemo from "@/components/fluid/LiveDemo";
import { directEdit } from "@/lib/fluid/edits";
import { trialCommand } from "@/lib/fluid/suggestions";

const title = "Night Market · Fluid";
const description =
  "Plan a night market. Add a task, ask for a different interface and keep working with the same data.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/fluid/demo/tasks" },
  openGraph: { title, description, url: "/fluid/demo/tasks", type: "website", images: [] },
  twitter: { title, description, card: "summary", images: [] },
};

// A direct link for a presentation. Build the same example the visitor
// can launch from the blank canvas, without contacting a provider.
export default function Demo() {
  const description = trialCommand("workspace");
  const result = directEdit(description, null);
  if (!result) throw new Error("Missing the built-in workspace");
  return <LiveDemo demo={{ design: result.design, focus: result.focus, description }} />;
}
