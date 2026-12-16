import { createContext, useContext, useLayoutEffect } from "react";
import type { TaskAction } from "@/lib/fluid/taskActions";
import { FluidError, type Design } from "@/lib/fluid/design";

type Apply = (action: TaskAction) => void;
export type TaskHandlers = Map<string, Apply>;
export const TaskActions = createContext<TaskHandlers | null>(null);

export function useTaskActions(id: string, apply: Apply) {
  const registrations = useContext(TaskActions);
  useLayoutEffect(() => {
    if (!registrations) return;
    registrations.set(id, apply);
    return () => {
      registrations.delete(id);
    };
  }, [registrations, id, apply]);
}

// The editor gives an instruction to one mounted app. No task values
// have to travel back to the editor or enter a design operation.
export function applyTaskAction(handlers: TaskHandlers, design: Design, focus: string, action: TaskAction) {
  const boards = design.parts.filter((part) => part.kind === "workspace");
  const target = boards.length === 1 ? boards[0] : boards.find((part) => part.id === focus);
  if (!target) throw new FluidError("Select the workspace you want to change first.");
  const handler = handlers.get(target.id);
  if (!handler) throw new FluidError("The workspace is still opening. Try again in a moment.");
  handler(action);
}
