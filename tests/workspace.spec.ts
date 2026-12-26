import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
const root = (process.env.SITE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/");
const workspace = root + "workspace/";
const secret = "fictional river stones 093";
test.use({ launchOptions: { channel: "chrome" } });
test.setTimeout(210000);
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(20000);
});
const by = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).first();
const fill = (p: Page, name: string, value: string) =>
  p.getByRole("textbox", { name, exact: true }).fill(value);
const click = (p: Page, name: string) => by(p, name).click({ timeout: 20000 });
async function fits(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
}
async function snap(p: Page, name: string) {
  if (!process.env.SHOTS) return;
  await p.screenshot({ path: process.env.SHOTS + "/" + name + ".png", fullPage: true });
}
async function swipe(p: Page, x: number, y: number) {
  const locator = p.locator(".swipeCard");
  await locator.scrollIntoViewIfNeeded();
  const box = (await locator.boundingBox())!;
  const cd = await p.context().newCDPSession(p);
  for (let i = 0; i <= 5; i++) {
    const points = [{ x: box.x + box.width / 2 + (x * i) / 5, y: box.y + box.height / 2 + (y * i) / 5 }];
    await cd.send("Input.dispatchTouchEvent", {
      type: i === 0 ? "touchStart" : "touchMove",
      touchPoints: points,
    });
  }
  await cd.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cd.detach();
}
test.describe("Phone deck", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("cancel, pass, undo, save and swipe up on demo", async ({ page }) => {
    await page.goto(root);
    const card = page.locator(".swipeCard");
    await expect(card).toContainText("Forma");
    await fits(page);
    await swipe(page, -15, 4);
    await expect(card).toContainText("Forma");
    await swipe(page, -117, 6);
    await expect(card).toContainText("Sundial");
    await click(page, "Undo");
    await expect(card).toContainText("Forma");
    await swipe(page, 125, 3);
    await expect(card).toContainText("Sundial");
    await page.getByRole("button", { name: /^Saved/ }).click();
    await expect(page.locator(".job")).toContainText("Forma");
    await page.getByRole("button", { name: /^Open roles/ }).click();
    await swipe(page, 5, -134);
    await expect(page.getByRole("dialog")).toContainText("Frontend Developer");
    await click(page, "Cancel");
    await click(page, "List view");
    await expect(page.locator(".job")).toHaveCount(4);
  });
  test("a live board interface with a controlled feed and employer handoff", async ({
    page,
    context,
  }) => {
    const requests: string[] = [],
      destinations: string[] = [],
      errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let version = 1,
      closed = false;
    const roles = [101, 102, 103].map((id) => ({
      title: "Map researcher " + id,
      company_name: "Example",
      id,
      location: { name: "Toronto" },
    }));
    await context.route("https://boards-api.greenhouse.io/**", async (route) => {
      const r = route.request();
      expect(r.method()).toBe("GET");
      expect(r.headers().referer).toBeUndefined();
      requests.push(r.url());
      const path = new URL(r.url()).pathname;
      if (path.endsWith("/jobs")) return route.fulfill({ json: { jobs: roles } });
      const job = roles.find((j) => path.endsWith("/" + j.id))!;
      if (closed) return route.fulfill({ status: 404, body: "" });
      await route.fulfill({
        json: {
          ...job,
          content: "&lt;p&gt;Design new maps&lt;/p&gt;",
          absolute_url: "https://example.org/apply/" + job.id,
          questions: [{ label: version === 1 ? "Your role" : "Provide a portfolio", required: true }],
        },
      });
    });
    await context.route("https://example.org/**", (r) => {
      destinations.push(r.request().url());
      return r.fulfill({ body: "Fixture" });
    });
    await page.goto(root);
    await page.getByRole("link", { name: /My workspace/ }).click();
    await by(page, "Try without saving").waitFor();
    await snap(page, "entry-phone");
    await click(page, "Try without saving");
    await click(page, "Discover jobs");
    await fill(page, "Greenhouse board name or URL", "testboard");
    await click(page, "Load jobs");
    const card = page.locator(".swipeCard");
    await expect(card).toContainText("101");
    await fits(page);
    await snap(page, "board-phone");
    await click(page, "View role");
    await expect(page.getByRole("dialog")).toContainText("Design new maps");
    await click(page, "Close");
    await swipe(page, 117, 0);
    await expect(card).toContainText("102");
    await click(page, "Undo");
    await expect(card).toContainText("101");
    await swipe(page, 0, -127);
    await expect(page.getByRole("heading", { name: "Application draft" })).toBeVisible();
    await fill(page, "Private notes", "PRIVATE_ONLY_86");
    await fill(page, "Résumé for this job", "A test résumé");
    closed = true;
    await click(page, "Review application");
    await expect(page.getByRole("alert")).toContainText("unavailable");
    version++;
    closed = false;
    await click(page, "Review application");
    await expect(page.getByRole("alert")).toContainText("Provide a portfolio");
    await click(page, "Use updated listing");
    await expect(page.getByRole("status")).toContainText("Listing updated");
    await click(page, "Review application");
    await expect(by(page, "Open employer form")).toBeDisabled();
    expect(destinations).toEqual([]);
    expect(requests.join("")).not.toContain("PRIVATE");
    await page.getByRole("checkbox").check();
    const popup = context.waitForEvent("page");
    await page.getByRole("link", { name: "Open employer form" }).click();
    const employer = await popup;
    await employer.waitForLoadState();
    await employer.close();
    expect(destinations).toEqual(["https://example.org/apply/101"]);
    await expect(page.getByRole("status")).toContainText("Handoff approved");
    await click(page, "Track status");
    await expect(page.getByLabel("Application status")).toHaveValue("Preparing");
    await page.getByLabel("Application status").selectOption("Applied");
    await expect(by(page, "Record status")).toBeDisabled();
    await page.getByRole("checkbox").check();
    await click(page, "Record status");
    await expect(page.getByText("Applied · self-reported")).toBeVisible();
    await fits(page);
    await page.reload();
    await expect(by(page, "Create workspace")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
test("browser vault, manual application, restore, conflicting writes", async ({
  page,
  context,
  browser,
}) => {
  const outbound: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(root) && !r.url().startsWith("blob:")) outbound.push(r.url());
  });
  await page.goto(workspace);
  await snap(page, "entry");
  await page.getByLabel("Passphrase", { exact: true }).fill(secret);
  await page.getByLabel("Confirm passphrase").fill("does not match");
  await click(page, "Create workspace");
  await expect(page.getByRole("alert")).toContainText("match");
  await page.getByLabel("Confirm passphrase").fill(secret);
  await click(page, "Create workspace");
  await click(page, "Set up profile");
  await page.locator("input[type=file]").setInputFiles({
    name: "example.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Jamie Sample\njamie@example.org\nCampus transit"),
  });
  await expect(page.getByLabel("Full name")).toHaveValue("Jamie Sample");
  await click(page, "Save profile");
  await click(page, "Add job");
  await fill(page, "Job posting URL", "http://example.org/unsafe");
  await click(page, "Enter job details");
  await expect(page.getByRole("alert")).toContainText("HTTPS");
  await fill(page, "Job posting URL", "https://example.org/posting");
  await click(page, "Enter job details");
  await fill(page, "Job title", "Intern");
  await fill(page, "Employer", "City Transit");
  await fill(page, "Requirements and questions", "What was your project?");
  await click(page, "Save job");
  await click(page, "Start a letter outline");
  await click(page, "Review application");
  await expect(page.getByRole("alert")).toContainText("bracketed");
  await fill(page, "Cover letter", "Dear transit team, I worked on the campus map.");
  await click(page, "Add answer");
  await fill(page, "Question", "Project");
  await fill(page, "Your answer", "I tested route planning.");
  await click(page, "Save to bank");
  await expect(page.getByText("In answer bank")).toBeVisible();
  await fill(page, "Private notes", "private note 274");
  await click(page, "Save changes");
  await expect(page.getByRole("status")).toContainText("saved");
  const file = page.waitForEvent("download");
  await click(page, "TXT");
  expect(await readFile(await (await file).path(), "utf8")).toContain("Campus transit");
  await click(page, "Storage");
  const downloading = page.waitForEvent("download");
  await click(page, "Download encrypted backup");
  const bytes = await readFile(await (await downloading).path());
  for (const text of [secret, "private note", "City Transit", "Jamie", "jamie@example.org"])
    expect(bytes.includes(Buffer.from(text))).toBe(false);
  await click(page, "Lock");
  await page.getByLabel("Passphrase").fill("bad key");
  await click(page, "Unlock workspace");
  await expect(page.getByRole("alert")).toContainText("passphrase");
  const unlock = async (p: Page) => {
    await p.goto(workspace);
    await p.getByLabel("Passphrase").fill(secret);
    await click(p, "Unlock workspace");
    await expect(p.locator(".tracking")).toContainText("City Transit");
  };
  await unlock(page);
  await snap(page, "tracker");
  const stale = await context.newPage();
  await unlock(stale);
  await page.locator(".tracking").click();
  await expect(page.getByLabel("Private notes")).toHaveValue("private note 274");
  await click(page, "Save changes");
  await expect(page.getByRole("status")).toContainText("saved");
  await stale.locator(".tracking").click();
  await click(stale, "Save changes");
  await expect(stale.getByRole("alert")).toContainText("Another tab");
  await stale.close();
  const fresh = await browser.newContext();
  const target = await fresh.newPage();
  await target.goto(workspace);
  await click(target, "Restore from backup");
  await target
    .locator("input[type=file]")
    .setInputFiles({ name: "backup.folio", mimeType: "application/octet-stream", buffer: bytes });
  await target.getByLabel("Passphrase").fill(secret);
  await click(target, "Restore workspace");
  await expect(target.locator(".tracking")).toContainText("City Transit");
  await expect(target.locator(".kit")).toContainText("1 saved");
  await fresh.close();
  expect(outbound).toEqual([]);
});
