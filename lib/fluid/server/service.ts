import { z } from "zod";
import { FluidError, MAX_PROMPT, readDesign, seedPattern } from "../design.ts";
import { generate, type Generator } from "./router.ts";
import type { Keys } from "./providers.ts";
import { Store, type Database } from "./storage.ts";

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const id = z.string().regex(seedPattern);
const editRequest = z.strictObject({
  id: z.uuid(),
  prompt: z.string().trim().min(1).max(MAX_PROMPT),
  design: z.unknown(),
  focus: z.string().max(32),
});
const publication = z.strictObject({ id, proof: hex, design: z.unknown() });

export function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export function failure(error: unknown) {
  if (error instanceof FluidError) return reply({ error: error.message }, error.status);
  return reply({ error: "Fluid is temporarily unavailable. Please try again." }, 503);
}

export async function bodyText(request: Request) {
  const max = 88000;
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new FluidError("Expected a JSON request.", 415);
  if (!request.body || Number(request.headers.get("content-length")) > max)
    throw new FluidError("This request is too large.", 413);
  const reader = request.body.getReader();
  let size = 0;
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) throw new FluidError("This request is too large.", 413);
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
function invalid(): never {
  throw new FluidError("Fluid couldn’t read this request. Your design hasn’t changed.", 400);
}

export async function serve(
  request: Request,
  visitor: string,
  db: Database,
  keys: Keys,
  build: Generator = generate,
) {
  const store = new Store(db);
  const path = new URL(request.url).pathname;
  const method = request.method;
  const seed = /^\/seeds\/([a-f0-9]{32})$/.exec(path)?.[1];
  try {
    if (!hex.safeParse(visitor).success) throw new FluidError("Missing visitor session.", 403);
    if (seed && method === "GET") return reply({ design: await store.view(seed) });
    if (method !== "POST" && method !== "DELETE") throw new FluidError("No such action.", 404);
    let body;
    try {
      body = JSON.parse(await bodyText(request));
    } catch (error) {
      if (error instanceof FluidError) throw error;
      invalid();
    }
    if (path === "/edit" && method === "POST") {
      const parsed = editRequest.safeParse(body);
      if (!parsed.success) invalid();
      const { prompt, id, focus } = parsed.data;
      const design = parsed.data.design === null ? null : readDesign(parsed.data.design);
      if (!design && parsed.data.design !== null) invalid();
      if (focus && focus !== "page" && !design?.parts.some((p) => p.id === focus)) invalid();
      await store.reserve(visitor, id);
      let response;
      try {
        request.signal.throwIfAborted();
        const { edit, provider } = await build({ prompt, design, focus }, store, keys, request.signal);
        request.signal.throwIfAborted();
        response = reply({ ...edit, provider });
      } finally {
        await store.finish(visitor, id, !!response);
      }
      return response;
    }
    if (path === "/seeds" && method === "POST") {
      const parsed = publication.safeParse(body);
      if (!parsed.success) invalid();
      const design = readDesign(parsed.data.design);
      if (!design) invalid();
      const { id, proof } = parsed.data;
      await store.publish(visitor, id, proof, design);
      return reply({ id });
    }
    if (seed && method === "DELETE") {
      const parsed = z.strictObject({ token: hex }).safeParse(body);
      if (!parsed.success) invalid();
      await store.remove(seed, parsed.data.token);
      return reply({ deleted: true });
    }
    throw new FluidError("No such action.", 404);
  } catch (error) {
    return failure(error);
  }
}
