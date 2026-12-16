import { createContext, useContext, useLayoutEffect } from "react";
import type { SalesAction } from "@/lib/fluid/sales/actions";
import { FluidError, type Design } from "@/lib/fluid/design";

import type { Filters } from "@/lib/fluid/sales/metrics";
// An undo point knows which workspace to call. Private filters never enter a
// design, saved draft, AI prompt or JSON representation of the undo stack.
export type QueryPoint = { app: string };
type QueryState = { filters: Filters; calendarDay?: string };
type HistoryControls = { read: (version: number) => QueryState; restore: (state: QueryState) => void };
const privateQueries = new WeakMap<QueryPoint, QueryState>();
export function captureQuery(handlers: SalesHandlers, app: string, version = 0) {
  const current = handlers.get(app);
  if (!current) return;
  const token = { app };
  privateQueries.set(token, current.query.read(version));
  return token;
}
export function restoreQuery(handlers: SalesHandlers, point: QueryPoint) {
  const value = privateQueries.get(point);
  if (value) handlers.get(point.app)?.query.restore(value);
}
type Handler = (action: SalesAction) => void;
type Resolve = (text: string, named: boolean) => SalesAction | undefined;
export type SalesHandlers = Map<
  string,
  { query: HistoryControls; handle: Handler; resolve: Resolve; mentions: (text: string) => boolean }
>;
// Only opaque action IDs cross the boundary. Snapshots and messages can
// contain private text, so the CRM owns those in the live session.
export type RecordEvent = "commit" | "undo" | "redo";
export const SalesChanges = createContext<{
  last?: string;
  closeLinkedTour?: () => void;
  tourEnabled?: boolean;
  request?: (prompt: string) => void;
  notify: (section: string, stamp: string, event: RecordEvent) => void;
} | null>(null);
export const SalesActions = createContext<SalesHandlers | null>(null);

export function useSalesActions(
  id: string,
  handler: Handler,
  mentions: (text: string) => boolean,
  resolve: Resolve,
  query: HistoryControls,
) {
  const handlers = useContext(SalesActions);
  useLayoutEffect(() => {
    if (!handlers) return;
    handlers.set(id, { handle: handler, mentions, resolve, query });
    return () => {
      handlers.delete(id);
    };
  }, [id, handler, handlers, mentions, resolve, query]);
}

export function applySalesAction(
  handlers: SalesHandlers,
  design: Design,
  focus: string,
  action: SalesAction,
) {
  const apps = design.parts.filter((part) => part.kind === "crm");
  const app = apps.length === 1 ? apps[0] : apps.find((p) => p.id === focus);
  if (!app) throw new FluidError("Select one CRM before changing a record.");
  const handler = handlers.get(app.id);
  if (!handler) throw new FluidError("The sales workspace is still opening. Try in a moment.");
  handler.handle(action);
}
