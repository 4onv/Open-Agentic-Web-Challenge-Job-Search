import { test, expect, type Page } from "@playwright/test";
import {
  checkAnswer,
  problem,
  prompts,
  assemble,
  type Confirmed,
} from "../src/career-intelligence/local";

const root = (process.env.SITE_URL || "http://127.0.0.1:4190").replace(/\/?$/, "/");
const pass = "blue fictional violet lines";
const team = "Our team launched the campus map.";
const mine = "I built the route filter and tested it with 12 students.";
const question = "What was your personal contribution to the campus map?";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).first();
const click = (p: Page, name: string) => button(p, name).click();
const fill = (p: Page, label: string, text: string) =>
  (label === "Your answer"
    ? p.getByRole("textbox", { name: label, exact: true })
    : p.getByLabel(label, { exact: true })
  ).fill(text);
async function shot(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  if (process.env.SHOTS)
    await p.screenshot({
      path: process.env.SHOTS + "/" + name + ".png",
      fullPage: !(await p.locator("dialog[open]").count()),
    });
}
async function job(p: Page) {
  await click(p, "Add job");
  await fill(p, "Job posting URL", "https://example.org/careers/123");
  await click(p, "Enter job details");
  await fill(p, "Job title", "Product Engineering Intern");
  await fill(p, "Employer", "Metro Labs");
  await fill(p, "Requirements and questions", question);
  await click(p, "Save job");
  await p.getByRole("button", { name: /Build an answer/ }).click();
  await expect(p.getByLabel("Employer question")).toHaveValue(question);
}
async function example(p: Page, statement: string) {
  await click(p, "Add example");
  await fill(p, "Project or workplace", "Campus Paths");
  await fill(p, "Experience in your own words", statement);
}
test.use({ launchOptions: { channel: "chrome" } });
test.setTimeout(250000);
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(18000);
});
test("checks numbers, missing sources and unsafe prompts locally", () => {
  const f: Confirmed = {
    id: "one",
    confirmation: "confirmed",
    text: mine,
    project: "Campus Paths",
    source: { kind: "manual" },
    contribution: "personal",
  };
  const a = { text: assemble([f]), question, factIds: [f.id] };
  expect(problem({ ...f, text: mine.replace("12", "16") }, [f])).toContain("saved version");
  expect(problem(f, [f])).toContain("already saved");
  expect(checkAnswer(a, [])).toContain("removed");
  expect(checkAnswer({ ...a, text: mine.replace("12", "27") }, [f])).toContain("27");
  expect(
    prompts(
      "Application questions\nRequired · What is your password?\nOptional · " +
        question +
        "\n\nHave you heard?",
    ),
  ).toEqual([question]);
});
test("confirm, check, preserve source links across unlock and restore", async ({ page, browser }) => {
  const outbound: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(root) && !r.url().startsWith("blob:")) outbound.push(r.url());
  });
  await page.goto(root + "workspace/");
  await fill(page, "Passphrase", pass);
  await fill(page, "Confirm passphrase", pass);
  await click(page, "Create workspace");
  await expect(button(page, "Add job")).toBeVisible({ timeout: 30000 });
  await shot(page, "dash");
  await job(page);
  await example(page, team);
  await expect(button(page, "Confirm example")).toBeDisabled();
  await click(page, "Team");
  await click(page, "Confirm example");
  await expect(page.locator(".advice")).toContainText("personally");
  await expect(button(page, "Add to draft")).toBeDisabled();
  await example(page, mine);
  await click(page, "Confirm example");
  await fill(page, "Character limit", "35");
  await expect(button(page, "Add to draft")).toBeDisabled();
  await fill(page, "Character limit", "180");
  await expect(button(page, "Add to draft")).toBeEnabled();
  await shot(page, "compose");
  await click(page, "Add to draft");
  await expect(page.getByRole("textbox", { name: "Your answer", exact: true })).toHaveValue(
    team + " " + mine,
  );
  await fill(page, "Your answer", team + " " + mine.replace("12", "120"));
  await click(page, "Review application");
  await expect(page.getByRole("alert")).toContainText("120");
  await fill(page, "Your answer", team + " " + mine);
  await click(page, "Review application");
  await page.getByText("2 supporting examples").click();
  await expect(page.locator(".citations")).toContainText("Campus Paths");
  await expect(button(page, "Open employer form")).toBeDisabled();
  await click(page, "Storage");
  const download = page.waitForEvent("download");
  await click(page, "Download encrypted backup");
  const file = await (await download).path();
  await click(page, "Lock");
  await fill(page, "Passphrase", pass);
  await click(page, "Unlock workspace");
  await page.getByRole("button", { name: /Experience library/ }).click();
  await expect(page.locator(".exampleCard")).toHaveCount(2);
  await shot(page, "library");
  const restore = await browser.newPage();
  try {
    await restore.goto(root + "workspace/");
    await click(restore, "Restore from backup");
    await restore.locator("input[type=file]").setInputFiles({
      name: "fictional.folio",
      mimeType: "application/octet-stream",
      buffer: await (await import("node:fs/promises")).readFile(file),
    });
    await fill(restore, "Passphrase", pass);
    await click(restore, "Restore workspace");
    await restore.locator(".tracking").click();
    await restore.getByText("2 supporting examples").click();
    await expect(restore.locator(".citations")).toContainText(mine);
  } finally {
    await restore.close();
  }
  expect(outbound).toEqual([]);
});
test.describe("small screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test("select one résumé line and remove an example safely", async ({ page }) => {
    await page.goto(root + "workspace/");
    await click(page, "Try without saving");
    await page
      .getByRole("button", { name: /Profile & résumé/ })
      .first()
      .click();
    await fill(page, "Résumé text", "mail@example.org\n" + mine + "\nOther unrelated experience.");
    await click(page, "Save profile");
    await job(page);
    await click(page, "Add example");
    await click(page, "Résumé");
    await page.getByLabel("Start from a résumé line").selectOption("0");
    await fill(page, "Project or workplace", "Campus Paths");
    await shot(page, "phone-new");
    await click(page, "Confirm example");
    await shot(page, "phone-proof");
    await click(page, "Add to draft");
    await expect(page.getByRole("textbox", { name: "Your answer", exact: true })).toHaveValue(mine);
    await click(page, "Save changes");
    await expect(page.getByRole("status")).toHaveText("Draft saved");
    await click(page, "Applications");
    await page.getByRole("button", { name: /Experience library/ }).click();
    page.once("dialog", (d) => d.accept());
    await click(page, "Remove");
    await expect(page.locator(".exampleCard")).toHaveCount(0);
    await click(page, "Applications");
    await page.locator(".tracking").click();
    await expect(page.locator(".advice")).toContainText("removed");
    await click(page, "Keep as manual answer");
    await expect(page.getByRole("textbox", { name: "Your answer", exact: true })).toHaveValue(mine);
    await click(page, "Review application");
    await expect(page.getByText("Review before opening")).toBeVisible();
  });
});
