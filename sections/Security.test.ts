import { expect, test, type Page } from "@playwright/test";

// The production CSP is only as good as the pages that still work under it. Collect every
// violation the browser reports while each page's interactive parts are exercised.
async function watchViolations(page: Page) {
  const violations: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on("console", (message) => {
    if (/Content Security Policy|CSP violation|Trusted Type/i.test(message.text())) violations.push(message.text());
  });
  page.on("pageerror", (error) => violations.push(`page error: ${error.message}`));
  return violations;
}

test("every route sends the security headers and the production CSP", async ({ request }) => {
  for (const path of ["/", "/fluid", "/fluid/s/" + "a".repeat(32)]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"], path).toBe("same-origin");
    expect(headers["permissions-policy"], path).toContain("camera=()");
    const csp = headers["content-security-policy"] ?? "";
    for (const directive of ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "img-src 'self'", "connect-src 'self'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"]) {
      expect(csp, `${path}: ${directive}`).toContain(directive);
    }
  }
  const home = (await request.get("/")).headers();
  expect(home["cross-origin-resource-policy"]).toBe("same-origin");
  expect(home["x-robots-tag"]).toBeUndefined();
  expect((await request.get("/opengraph-image")).headers()["cross-origin-resource-policy"]).toBe("cross-origin");
});

// /belong and /publicus were retired; their code is on the archive/belong-publicus branch.
test("the retired /belong and /publicus routes and their files are not served", async ({ request }) => {
  for (const path of ["/belong", "/belong/opengraph-image", "/belong/twitter-image", "/publicus", "/publicus/opengraph-image", "/publicus/twitter-image", "/publicus/work/blend-alchemy-demo.mp4", "/publicus/Rafeed_Iqbal_Publicus_Resume.pdf"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("the portfolio's terminal, help and image dialog run without CSP violations", async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto("/");
  await page.getByRole("button", { name: /^Open terminal/ }).click();
  const input = page.getByRole("textbox", { name: "Terminal command input" });
  await input.fill("help");
  await input.press("Enter");
  await expect(page.getByRole("region", { name: "Command help" })).toBeVisible();
  await input.fill("games");
  await input.press("Enter");
  await expect(page.getByRole("group", { name: "Terminal arcade" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Icon Training product website View image" }).click();
  await expect(page.getByRole("dialog", { name: "Icon Training product website" }).locator("img")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(violations).toEqual([]);
});

test("Fluid and its static shared viewer respect the portfolio CSP", async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto("/fluid");
  const field = page.getByRole("textbox", { name: "Describe your website or edit" });
  await field.fill("Add a gallery");
  await field.press("Enter");
  await page.locator(".fd-tile").first().click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByRole("button", { name: "Create link" }).click();
  const url = await page.getByLabel("Shared link", { exact: true }).inputValue();
  await page.goto(url);
  await expect(page.locator(".fd-tile")).toHaveCount(6);
  expect(violations).toEqual([]);
});

test("Fluid mutations require a same-origin request with bounded JSON", async ({ request, baseURL }) => {
  const data = { design: null, prompt: "Add a navbar", focus: "", id: crypto.randomUUID() };
  const foreign = await request.post("/api/fluid/edit", {
    headers: { origin: "https://example.org" },
    data,
  });
  expect(foreign.status()).toBe(403);
  expect(foreign.headers()["access-control-allow-origin"]).toBeUndefined();
  const text = await request.post("/api/fluid/edit", {
    headers: { origin: baseURL!, "content-type": "text/plain" },
    data: JSON.stringify(data),
  });
  expect(text.status()).toBe(415);
  const huge = await request.post("/api/fluid/edit", {
    headers: { origin: baseURL! },
    data: { ...data, extra: "a".repeat(90_000) },
  });
  expect(huge.status()).toBe(413);
  const extra = await request.post("/api/fluid/edit", {
    headers: { origin: baseURL! },
    data: { ...data, prompts: ["Unrelated history"] },
  });
  expect(extra.status()).toBe(400);
  expect(extra.headers()["cache-control"]).toContain("no-store");
  expect(await extra.text()).not.toContain("Unrelated history");
});
