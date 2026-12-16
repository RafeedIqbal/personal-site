import type { Kind } from "./design.ts";

// Short, local interactions for the Ideas panel. The exact same components
// and edit commands work when a visitor builds a larger page from scratch.
export const trials = [
  ["crm", "Relay CRM", "Rework a sales pipeline without losing a deal."],
  ["workspace", "Night Market", "Add a task. Switch views. Keep working."],
  ["writing", "A quiet draft", "Write a line, then try a different editing view."],
  ["checkout", "At the register", "Change a quantity, then check the same total in another view."],
  ["timesheet", "On the clock", "Log your hours. See the totals in a chart."],
  ["lights", "Lights out", "Make a move. Switch the board and finish the same puzzle."],
  ["darkroom", "Test prints", "Adjust the exposure and compare three print processes."],
  ["sequencer", "Loop station", "Set a beat. Rearrange the controls as it plays."],
  ["dashboard", "Listening habits", "Pick a time range and redraw the same data."],
  ["cropper", "Reframe a photo", "Move the crop, then change the frame."],
  ["weekly", "An open week", "Move an event and check its new day in another view."],
  ["calculator", "Pocket math", "Start a calculation and finish it on another keypad."],
  ["spirograph", "Inside the gears", "Adjust the gears and trace a different curve."],
] as const satisfies readonly [Kind, string, string][];

export const trialFor = (kind: Kind) => trials.find((entry) => entry[0] === kind);
export const viewPrompt = (mode: string) => "Switch to " + mode + " view";
