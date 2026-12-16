import type { Metadata } from "next";
import SalesDemo from "@/components/fluid/sales/SalesDemo";
import { directEdit } from "@/lib/fluid/edits";
import { trialCommand } from "@/lib/fluid/suggestions";

const title = "Relay CRM · Fluid";
const description =
  "Change a working sales CRM in plain language. Reshape the pipeline, add a field or calculate commission without losing your deals.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/fluid/demo" },
  openGraph: { title, description, url: "/fluid/demo", type: "website", images: [] },
  twitter: { title, description, card: "summary", images: [] },
};

// Keep the initial report close to today even before the browser supplies
// its calendar date. The sample book stays fixed from then on.
export const revalidate = 21600;

// A direct link for a presentation. Build the same example the visitor
// can launch from the blank canvas, without contacting a provider.
export default function Demo() {
  const description = trialCommand("crm");
  const result = directEdit(description, null);
  if (!result) throw new Error("Missing the built-in workspace");
  return (
    <SalesDemo
      day={new Date().toISOString().slice(0, 10)}
      demo={{ design: result.design, focus: result.focus, description }}
    />
  );
}
