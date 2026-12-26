import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({
  launchOptions: { channel: "chrome" },
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("Import a previous answer, download the receipt and start fresh", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto(process.env.SITE_URL || "http://127.0.0.1:4173/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const tap = async (name: string) => button(name).tap();
  await tap("Save Product Design Intern");
  await page.getByRole("button", { name: /^Saved/ }).tap();
  await expect(page.locator(".job")).toHaveCount(1);
  await page.locator(".kit").getByText("Answer bank").tap();
  await page.getByText("Add a previous answer").tap();
  await page.getByLabel("Project name").fill("Campus Paths");
  const answer = "I tested eight keyboard navigation paths.";
  await page.getByLabel("Personal contribution").fill(answer);
  await tap("Save changes");
  await tap("How it works");
  await tap("Next");
  await tap("Next");
  await tap("Try a role");
  await tap("Allow and start");
  await expect(page.locator("textarea")).toHaveValue(answer, {
    timeout: 20000,
  });
  await tap("Review");
  await tap("Approve & submit");
  const downloaded = page.waitForEvent("download");
  await tap("Download copy");
  const file = await downloaded;
  const receipt = await readFile(await file.path(), "utf8");
  expect(receipt).toContain(answer);
  expect(receipt).not.toContain("flexible hours");
  await tap("Done");
  await tap("Reset demo");
  await tap("Start fresh");
  await expect(page.getByText("0 saved answers")).toBeVisible();
  await tap("List view");
  await expect(page.locator(".job")).toHaveCount(4);
  await tap("Ask Folio");
  await page.getByLabel("Ask a question").fill("Any remote openings?");
  await tap("Send message");
  await expect(page.getByRole("log")).toContainText("Sundial");
  await expect(page.getByRole("log")).not.toContainText("Forma");
  await tap("Sundial · View role");
  await expect(
    page.getByRole("dialog", { name: "Role details" }),
  ).toBeVisible();
});
