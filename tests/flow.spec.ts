import { test, expect } from "@playwright/test";
const url = process.env.SITE_URL || "http://127.0.0.1:4173/";
test.use({ launchOptions: { channel: "chrome" } });
for (const mobile of [false, true]) {
  test(
    mobile
      ? "Touch applicant with imported résumé"
      : "Desktop applicant with saved answers",
    async ({ browser }) => {
      test.setTimeout(180000);
      const context = await browser.newContext({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1366, height: 768 },
        hasTouch: mobile,
        isMobile: mobile,
      });
      const page = await context.newPage();
      const errors: string[] = [],
        transfers: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.url().includes(":4174/") || r.url().includes("/employer/"))
          transfers.push(r.postData() || r.url());
      });
      await page.goto(url);
      const click = async (name: string) => {
        const b = page.getByRole("button", { name, exact: true }).first();
        if (mobile) await b.tap();
        else await b.click();
      };
      const note = mobile
        ? "I tested a new battery display."
        : "I built an accessible entrance filter.";
      const project = mobile ? "Battery" : "Campus Paths";
      if (mobile) {
        await click("Résumé Maya_Chen_Resume.pdf");
        const file = page.locator("input[type=file]");
        await file.setInputFiles({
          name: "empty.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(""),
        });
        await expect(page.getByRole("alert")).toBeVisible();
        await file.setInputFiles({
          name: "profile.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(
            "Riley Fox\nriley@example.com\nProject: Battery\nSecret text",
          ),
        });
        await expect(page.getByLabel("Project to use")).toHaveValue(project);
        await click("Save profile");
      }
      await click("Ask Folio");
      await click("What jobs are open?");
      await expect(page.getByRole("log")).toContainText(
        "Frontend Developer Intern",
      );
      await page.keyboard.press("Escape");
      await click("View role");
      await click("Cancel");
      expect(transfers).toHaveLength(0);
      await click("View role");
      await page.route(
        process.env.SITE_URL
          ? "**/employer/forma.json*"
          : "**/api/questions/forma",
        (r) => r.abort(),
        {
          times: 1,
        },
      );
      await click("Allow and start");
      await expect(page.getByRole("alert")).toContainText("Couldn’t get");
      await click("Allow and start");
      await expect(page.getByLabel("Project name")).toHaveValue(project);
      await expect(page.locator("textarea")).toHaveValue("");
      await click("Review");
      await expect(
        page.getByRole("dialog", { name: "Your application" }),
      ).toBeVisible();
      await page.locator("textarea").fill(note);
      await click("Save & exit");
      await page.reload();
      await page.getByRole("button", { name: /^Drafts/ }).click();
      await click("Resume draft");
      await expect(page.locator("textarea")).toHaveValue(note);
      await page.getByRole("checkbox").check();
      await click("Review");
      expect(transfers.join(" ")).not.toContain(note);
      const peer = await context.newPage();
      await peer.goto(
        (await page
          .getByRole("link", { name: "Employer view" })
          .getAttribute("href"))!,
      );
      await expect(peer.getByText("No applications yet")).toBeVisible();
      const toggle = peer.getByRole("checkbox").first();
      await toggle.check();
      await expect(toggle).toBeEnabled();
      await expect(toggle).toBeChecked();
      await click("Approve & submit");
      await expect(page.getByRole("alert")).toContainText("changed");
      await expect(peer.getByText("No applications yet")).toBeVisible();
      expect(transfers.join(" ")).not.toContain(note);
      await page.getByLabel("Portfolio link").fill("https://example.org/work");
      await click("Review");
      await click("Approve & submit");
      await expect(page.getByText(/Received ·/)).toBeVisible();
      const code = await page.getByText(/Received ·/).innerText();
      await expect(peer.getByText(code)).toBeVisible({ timeout: 20000 });
      await expect(peer.getByText(note, { exact: true })).toBeVisible();
      await click("Done");
      await page.getByRole("button", { name: /^Open roles/ }).click();
      await click("View role");
      await click("Allow and start");
      await expect(page.locator("textarea")).toHaveValue(note);
      await expect(page.getByText(/Answer bank · Forma/)).toBeVisible();
      await page.locator("textarea").fill("a".repeat(121));
      await expect(page.getByRole("button", { name: "Review" })).toBeDisabled();
      await page.locator("textarea").fill(note);
      if (mobile) {
        await click("Discard");
        await click("Discard draft");
        await page.locator(".kit").getByText("Answer bank").click();
        await click("Remove answer");
        await click("Save changes");
        await click("View role");
        await click("Allow and start");
        await expect(page.locator("textarea")).toHaveValue("");
        await page.locator("textarea").fill("I added a second control.");
      }
      await click("Review");
      await page.getByRole("button", { name: "Approve & submit" }).dblclick();
      await expect(page.getByText(/Received ·/)).toBeVisible();
      await expect(peer.getByRole("article")).toHaveCount(2, {
        timeout: 20000,
      });
      expect(transfers.join(" ")).not.toMatch(
        /Secret text|flexible hours|during exams|private notes|skills: TypeScript/i,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0);
      expect(errors).toEqual([]);
      await context.close();
    },
  );
}
