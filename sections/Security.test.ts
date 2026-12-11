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
  for (const path of ["/"]) {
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

