"use client";

import Editor from "./Editor";
import { FirstWidget } from "./extra/Extra";
import { collection } from "./sets/common";
import Workspace from "./sets/Workspace";
import type { Props } from "./extra/common";
import type { Step } from "./session";

// The presentation URL has a known first frame. Include just the board
// here so it can render with the heading, before hydration. The blank
// editor still downloads only the tools a visitor chooses.
const Board = collection({ workspace: Workspace });

const renderBoard = (props: Props) => <Board {...props} />;

export default function LiveDemo({ demo }: { demo: Step }) {
  return (
    <FirstWidget.Provider value={{kind:"workspace",render:renderBoard}}>
      <Editor demo={demo} />
    </FirstWidget.Provider>
  );
}
