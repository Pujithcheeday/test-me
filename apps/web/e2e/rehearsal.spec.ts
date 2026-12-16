import { expect, test } from "@playwright/test";

test.describe("test-me academy & rehearsal studio", () => {
  test("cinematic landing, zero console errors, and synthetic sample demo flow", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Own the stage/i })
    ).toBeVisible();
    expect(consoleErrors).toEqual([]);

    await page.getByRole("link", { name: /Explore Demo/i }).click();
    await expect(page).toHaveURL(/\/practice\?sample=1/);
    await expect(page.getByText("Sample rehearsal (synthetic)")).toBeVisible();
    await expect(page.getByText("00:14", { exact: true })).toBeVisible();

    // Add a timestamped note and verify it appears
    await page.getByPlaceholder("Note at current time...").fill("Check middle energy");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.locator('input[value="Check middle energy"]')).toBeVisible();
  });

  test("academy routes render cleanly (dashboard, stages, arena, analytics)", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /Ready to own the stage/i })
    ).toBeVisible();

    await page.goto("/stages");
    await expect(
      page.getByRole("heading", { name: "Virtual Stage Studio" })
    ).toBeVisible();

    await page.goto("/arena");
    await expect(
      page.getByRole("heading", { name: "Personalized Practice Arena" })
    ).toBeVisible();

    await page.goto("/analytics");
    await expect(
      page.getByRole("heading", { name: "Speech Analytics Workspace" })
    ).toBeVisible();
  });

  test("full local rehearsal with synthetic mic, spacebar pause, and retry comparison", async ({
    page,
  }) => {
    await page.goto("/practice");

    await expect(page.getByRole("tab", { name: /Purpose/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await page.getByPlaceholder("e.g. Club Icebreaker / Seed Pitch").fill("Demo Speech");
    await page.getByRole("button", { name: /Next: Room/i }).click();

    await expect(page.getByRole("tab", { name: /Room/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await page.getByRole("button", { name: /Next: Sound check/i }).click();

    const countdownCheckbox = page.getByLabel("10-second walk-back countdown");
    if (await countdownCheckbox.isChecked()) {
      await countdownCheckbox.uncheck();
    }
    await page.getByRole("button", { name: /Test microphone/i }).click();
    await page.getByRole("button", { name: /Start rehearsal/i }).click();

    await expect(page.getByRole("button", { name: /End rehearsal/i })).toBeVisible();
    await page.waitForTimeout(1100);
    await page.keyboard.press("Space");
    await expect(page.getByText("Paused")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

    await page.getByRole("button", { name: /End rehearsal/i }).click();

    await expect(page.getByText("Focused section retry (15–60s)")).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("button", { name: /Retry this passage/i }).click();
    await expect(page.getByText("Retry take")).toBeVisible();
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: /End rehearsal/i }).click();

    await expect(page.getByText("Side-by-side passage comparison")).toBeVisible({
      timeout: 15000,
    });
  });

  test("keyboard navigation and reduced motion at phone and desktop viewports", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Studio settings" })).toBeVisible();

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toBeVisible();
    await context.close();
  });
});
