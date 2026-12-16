"use client";

import Editor from "../Editor";
import { FirstWidget } from "../extra/Extra";
import type { Step } from "../session";
import type { Props } from "../extra/common";
import { SalesDay } from "./controller";
import SalesApp from "./SalesApp";

const render = (props: Props) => <SalesApp {...props} />;

export default function SalesDemo({ demo, day }: { demo: Step; day: string }) {
  return (
    <SalesDay.Provider value={day}>
      <FirstWidget.Provider value={{ kind: "crm", render }}>
        <Editor demo={{ ...demo, id: "relay-v1" }} />
      </FirstWidget.Provider>
    </SalesDay.Provider>
  );
}
