import type { Metadata } from "next";
import Editor from "@/components/fluid/Editor";

const title = "Shared design · Fluid";
const description = "Explore this design or use it as the starting point for your own.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: null,
  robots: { index: false, follow: false, nocache: true },
  openGraph: { title, description, type: "website", images: [] },
  twitter: { title, description, card: "summary", images: [] },
};

export default function SharedDesign() {
  return <Editor shared />;
}
