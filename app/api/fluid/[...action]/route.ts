import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { bodyText, failure, reply, serve } from "@/lib/fluid/server/service";
import type { Database } from "@/lib/fluid/server/storage";

export const runtime = "nodejs";
export const maxDuration = 55;
const dev = globalThis as typeof globalThis & { fluidDB?: Database; fluidSalt?: string };

function session(request: NextRequest, secret: string, secure: boolean) {
  const mac = (value: string) => createHmac("sha256", secret).update(value).digest("hex");
  const name = secure ? "__Host-fluid" : "fluid-local";
  const cookie = request.cookies.get(name)?.value;
  if (cookie && /^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(cookie)) {
    const [id, proof] = cookie.split(".");
    if (timingSafeEqual(Buffer.from(proof), Buffer.from(mac(id)))) return { visitor: mac("visitor/" + id) };
  }
  const id = randomBytes(32).toString("hex");
  return {
    visitor: mac("visitor/" + id),
    cookie:
      name +
      "=" +
      id +
      "." +
      mac(id) +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000" +
      (secure ? "; Secure" : ""),
  };
}

async function handle(request: NextRequest) {
  try {
    const path = request.nextUrl.pathname.slice("/api/fluid".length);
    if (!/^\/(edit|seeds(?:\/[a-f0-9]{32})?)$/.test(path)) return reply({ error: "Unknown action." }, 404);
    // Link management checks availability without sending a design to the browser.
    const method = request.method === "HEAD" ? "GET" : request.method;
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    const local = !process.env.VERCEL && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host ?? "");
    const url = process.env.FLUID_WORKER_URL;
    const secret = process.env.FLUID_WORKER_KEY;
    const proxy =
      !(local && process.env.FLUID_OFFLINE === "1") &&
      url &&
      secret &&
      /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url);
    if (!proxy && !local) return failure(null);
    if (
      method !== "GET" &&
      (origin !== (local ? "http://" : "https://") + host ||
        request.headers.get("sec-fetch-site") === "cross-site")
    ) {
      return reply({ error: "Open Fluid on this site to make changes." }, 403);
    }
    const { visitor, cookie } = session(
      request,
      secret || (dev.fluidSalt ??= randomBytes(32).toString("hex")),
      !local,
    );
    const init: RequestInit = {
      method,
      body: method === "GET" ? undefined : await bodyText(request),
      headers: {
        "content-type": "application/json",
        "x-fluid-visitor": visitor,
        ...(proxy ? { authorization: "Bearer " + secret } : {}),
      },
      signal: request.signal,
      redirect: "error",
      cache: "no-store",
    };
    let result: Response;
    if (proxy) {
      const upstream = await fetch(url + path, init);
      if (!upstream.headers.get("content-type")?.includes("application/json")) return failure(null);
      result = reply(await upstream.json(), upstream.status);
    } else {
      const { sqlite } = await import("@/lib/fluid/server/sqlite");
      const db = (dev.fluidDB ??= sqlite(".next/fluid-local.sqlite").db);
      const keys = {
        JEV_API_KEY: process.env.JEV_API_KEY,
        CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
        CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
      };
      const offline = process.env.FLUID_OFFLINE === "1" || !(keys.CLAUDE_API_KEY || keys.CHATGPT_API_KEY);
      const build = offline ? (await import("@/lib/fluid/server/local-examples")).localExamples : undefined;
      result = await serve(new Request("http://localhost" + path, init), visitor, db, keys, build);
    }
    if (request.method === "HEAD")
      return new Response(null, { status: result.status, headers: result.headers });
    if (cookie && method !== "GET") result.headers.set("Set-Cookie", cookie);
    return result;
  } catch (error) {
    return failure(error);
  }
}
export { handle as GET, handle as HEAD, handle as POST, handle as DELETE };
