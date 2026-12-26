import { test, expect } from "@playwright/test";
const root = (process.env.SITE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/");
test.use({ launchOptions: { channel: "chrome" }, reducedMotion: "reduce" });
test.setTimeout(140000);
test.describe("Touch on the job gallery", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("manual gestures and a closed posting recover without a false application", async ({
    page,
  }) => {
    let closed = true,
      reads = 0;
    await page.route("https://boards-api.greenhouse.io/**", (route) => {
      reads++;
      const id = Number(new URL(route.request().url()).pathname.split("/").pop());
      if (closed) return route.fulfill({ status: 404 });
      return route.fulfill({
        json: {
          id,
          title: "Fixture engineer",
          company_name: "Example",
          location: { name: "Boston" },
          absolute_url: "https://example.org/jobs/" + id,
          content: "Write a map editor",
          questions: [],
        },
      });
    });
    await page.goto(root + "workspace/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(button("Play gallery")).toBeVisible();
    const box = (await page.locator(".covers").boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    for (let i = 0; i < 6; i++)
      await touch.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: box.x + box.width / 2 - i * 18, y: box.y + box.height / 2 }],
      });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator(".jog")).toContainText("Stripe");
    await button("Next job").press("ArrowLeft");
    await expect(page.locator(".jog")).toContainText("Figma");
    expect(reads).toBe(0);
    await page.locator(".caption").click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(button("Use this job")).toBeDisabled();
    await button("Close").click();
    closed = false;
    await page.locator(".caption").click();
    await button("Use this job").click();
    await button("Try without saving").click();
    await button("Prepare application").click();
    await expect(page.getByRole("heading", { name: "Fixture engineer" })).toBeVisible();
    await expect(page.getByText("Save draft", { exact: true })).toBeVisible();
  });
});
test("multi-board recovery, deduplication, private filters and saved searches after unlocking", async ({
  page,
}) => {
  let offline = true;
  const calls: string[] = [];
  await page.route("https://boards-api.greenhouse.io/**", (route) => {
    const request = route.request();
    calls.push(request.url());
    const company = request.url().includes("/stripe/") ? "Stripe" : "Figma";
    if (offline && company === "Stripe") return route.fulfill({ status: 503 });
    const job = {
      id: 101,
      company_name: company,
      title: company === "Figma" ? "Internal Tools" : "Stripe Internship",
      location: { name: company === "Figma" ? "Seattle" : "Toronto" },
    };
    return route.fulfill({ json: { jobs: [job, job, null, { id: "wrong" }] } });
  });
  await page.goto(root + "workspace/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const pass = "fictional maple reef 127";
  await page.getByLabel("Passphrase", { exact: true }).fill(pass);
  await page.getByLabel("Confirm passphrase").fill(pass);
  await button("Create workspace").click();
  await button("Discover jobs").click();
  await page.locator(".directoryOpen").click();
  const dir = page.getByRole("dialog");
  await dir.getByRole("button", { name: "Figma" }).click();
  await dir.getByRole("button", { name: "Stripe" }).click();
  await dir.getByRole("button", { name: "Load 2 boards" }).click();
  await expect(page.locator(".swipeCard")).toContainText("Internal Tools");
  await expect(button("Retry boards")).toBeVisible();
  offline = false;
  await button("Retry boards").click();
  await expect(page.locator(".searchBoard")).toContainText("2 roles");
  const filter = page.getByPlaceholder("Job title or location");
  await filter.fill("Intern");
  await expect(page.locator(".searchBoard")).toContainText("1 role");
  await expect(page.locator(".swipeCard")).toContainText("Stripe Internship");
  await filter.fill("Toronto intern");
  await expect(page.locator(".swipeCard")).toContainText("Stripe Intern");
  await button("Save search").click();
  await expect(button("Search saved")).toBeVisible();
  await button("Lock").click();
  await page.getByLabel("Passphrase", { exact: true }).fill(pass);
  await button("Unlock workspace").click();
  await button("Discover jobs").click();
  await page.locator(".savedSearches button").first().click();
  await expect(page.locator(".swipeCard")).toContainText("Stripe Intern");
  await expect(filter).toHaveValue("Toronto intern");
  expect(calls.length).toBe(6);
  expect(calls.every((url) => /\/boards\/(figma|stripe)\/jobs$/.test(url))).toBeTruthy();
  await button("Delete saved search 1").click();
  await expect(button("Save search")).toBeEnabled();
});
