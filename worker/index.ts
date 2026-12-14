import { serve, reply } from "../lib/fluid/server/service.ts";
import { sha256, Store, type Database } from "../lib/fluid/server/storage.ts";
import type { Keys } from "../lib/fluid/server/providers.ts";

type Environment = Keys & { DB: Database; FLUID_WORKER_KEY: string };

// Only the site's same-origin server route can call this service. No cross-origin browser API.
const worker = {
  async fetch(request: Request, env: Environment, ctx?: { waitUntil: (work: Promise<unknown>) => void }) {
    const proof = request.headers.get("authorization");
    if (
      !env.FLUID_WORKER_KEY ||
      !proof ||
      (await sha256(proof)) !== (await sha256("Bearer " + env.FLUID_WORKER_KEY))
    ) {
      return reply({ error: "Unauthorized." }, 403);
    }
    if (request.method === "POST" && Math.random() < 0.01) await new Store(env.DB).cleanup().catch(() => {});
    // Keep the request's finally blocks alive through a disconnected client.
    const response = serve(request, request.headers.get("x-fluid-visitor") ?? "", env.DB, env);
    ctx?.waitUntil(response.then(() => {}));
    return response;
  },
};

export default worker;
