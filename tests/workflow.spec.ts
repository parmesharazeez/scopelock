import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  // Keep unrelated journeys deterministic and avoid using live provider quota.
  await page.route("**/api/analyze", (route) =>
    route.fulfill({ json: { available: false } }),
  );
  await page.goto("./dashboard");
  await page.waitForLoadState("networkidle");
});
test("Review evidence, compare builds, draft questions and approve the sample reply", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.getByLabel("3 of 8 decisions confirmed")).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await btn("modern").click();
  await expect(page.getByRole("dialog")).toContainText(
    "I need a modern website",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Two-build test").click();
  await expect(page.getByRole("dialog")).toContainText("Website checkout");
  await btn("Close dialog").click();
  await btn("Client questions").click();
  await expect(page.locator(".question").first()).toContainText("Order method");
  await page
    .getByLabel("Launch date question", { exact: true })
    .fill("Which day?");
  await btn("Copy all").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Which day?");
  await btn("Add client reply").first().click();
  await btn("Use sample reply").click();
  await btn("Review changes").click();
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(4);
  for (const box of await boxes.all()) await box.check();
  await btn("Apply changes (4)").click();
  await expect(page.getByLabel("6 of 8 decisions confirmed")).toBeVisible();
  await btn("Brief").click();
  await btn("Edit brief").click();
  await expect(page.getByLabel("Project brief", { exact: true })).toHaveValue(
    /No online payments/,
  );
  await btn("Edit checklist").click();
  await expect(page.getByLabel("Deliverables checklist")).not.toHaveValue(
    /payments/i,
  );
  await expect(page.getByLabel("Deliverables checklist")).toHaveValue(
    /selected shirt and size/,
  );
  const saving = page.waitForEvent("download");
  await btn("Download brief").click();
  expect((await saving).suggestedFilename()).toContain("Clothing");
  await page.reload();
  await expect(page.getByLabel("6 of 8 decisions confirmed")).toBeVisible();
  await btn("Clear project").click();
  await btn("Clear and restore sample").click();
  await expect(page.getByLabel("3 of 8 decisions confirmed")).toBeVisible();
});
test("A new project supports manual corrections and selective approval", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("New request").click();
  await page
    .getByLabel("Client message")
    .fill("Need a website for our bakery. Launch March 5. Launch March 10.");
  await btn("Review request").click();
  await page.getByRole("button", { name: /^Launch date / }).click();
  await expect(page.getByRole("dialog")).toContainText("Multiple mentions");
  await page.getByLabel("Decision status").selectOption("Confirmed");
  await page.getByLabel("Decision wording").fill("March 10");
  await btn("Save decision").click();
  await btn("Add client reply").click();
  await page
    .getByLabel("Client reply", { exact: true })
    .fill("Budget ₹5000. 25 products.");
  await btn("Review changes").click();
  await page.getByRole("checkbox", { name: /Budget/ }).check();
  await btn("Apply changes (1)").click();
  await btn("Brief").click();
  await btn("Edit brief").click();
  await expect(page.getByLabel("Project brief", { exact: true })).toHaveValue(
    /₹5000/,
  );
  await expect(
    page.getByLabel("Project brief", { exact: true }),
  ).not.toHaveValue(/25 products/);
  await expect(page.getByLabel("Project brief", { exact: true })).toHaveValue(
    /March 10/,
  );
});
test("Switch samples, browse evidence, sort, and edit the brief", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Open first").click();
  await expect(page.locator(".decision").first()).toContainText("Launch date");
  await btn("Hide highlights").click();
  await btn("Show highlights").click();
  await btn("Switch sample project").click();
  await page.getByText("Dental clinic", { exact: true }).click();
  await btn("Review request").click();
  await page.getByRole("button", { name: /^Launch date / }).click();
  await expect(page.getByRole("dialog")).toContainText("Multiple mentions");
  await btn("Next decision").click();
  await expect(page.getByRole("dialog")).toContainText("Visual style");
  await btn("Close dialog").click();
  await btn("Brief").click();
  await btn("Edit brief").click();
  await page
    .getByLabel("Project brief", { exact: true })
    .fill("Custom project details");
  await btn("Done editing").click();
  await expect(page.locator(".freeText").first()).toContainText(
    "Custom project details",
  );
  await btn("Edit checklist").click();
  await page.getByLabel("Deliverables checklist").fill("Check booking");
  await btn("Done editing").click();
  await page.getByRole("checkbox", { name: "Check booking" }).check();
  await expect(page.getByText("1 of 1 done")).toBeVisible();
});
test("Gemini sends no message until consent and preserves the review on failure", async ({
  page,
}) => {
  let sent = 0;
  await page.route("**/api/analyze", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { available: true } });
    sent++;
    return route.fulfill({ status: 429, json: { error: "quota" } });
  });
  await page.reload();
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Check with Gemini").click();
  await expect(page.getByRole("dialog")).toContainText("clothing brand");
  expect(sent).toBe(0);
  await btn("Send to Gemini").click();
  await expect(page.getByText("Retry Gemini")).toBeVisible();
  expect(sent).toBe(1);
  await expect(page.getByLabel("3 of 8 decisions confirmed")).toBeVisible();
});

test("Project header handles long names and jumps to decisions", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const title =
    "Spring collection storefront with custom orders and international shipping";
  await btn("Rename project").click();
  await page.getByLabel("Project name").fill(title);
  await btn("Save name").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await btn("Review decisions").click();
  await expect(page.locator("#review")).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Scope review" }),
  ).toBeInViewport();
  await btn("Client questions").click();
  await btn("View brief").click();
  await expect(btn("Print / PDF")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".projectBanner")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});

test("Client exports respect edited questions and checklist visibility", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const message = "Which Friday should we launch?";
  await button("Questions").click();
  await page.getByLabel("Launch date question", { exact: true }).fill(message);
  await button("View brief").click();
  await page.getByRole("checkbox").first().check();
  await button("Client preview").click();
  const preview = page.getByRole("article", { name: "Client brief" });
  await expect(preview).toContainText(message);
  await expect(preview).not.toContainText("Can we launch ASAP?");
  await expect(preview.getByRole("img", { name: "Complete" })).toHaveCount(1);
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await button("Copy for client").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("[x] Build the clothing brand website.");
  await page.getByLabel("Include deliverables checklist").uncheck();
  await expect(preview).not.toContainText("Deliverables checklist");
  const downloading = page.waitForEvent("download");
  await button("Download text").click();
  const text = await readFile(await (await downloading).path(), "utf8");
  expect(text).toContain(message);
  expect(text).not.toContain("Deliverables checklist");
  expect(text).not.toContain("Can we launch ASAP?");
  await button("Copy for client").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(text);
  await page.emulateMedia({ media: "print" });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText(message);
  await expect(button("Back to brief")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await button("Back to brief").click();
  await expect(page.getByText("1 of 2 done")).toBeVisible();
  await page.reload();
  await button("Brief").click();
  await button("Client preview").click();
  await expect(
    page.getByLabel("Include deliverables checklist"),
  ).not.toBeChecked();
});

test("Preview uses manual wording without repeating the generated scope", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Brief").click();
  await button("Edit brief").click();
  await page
    .getByLabel("Project brief", { exact: true })
    .fill("Please confirm the first release.");
  await button("Client preview").click();
  const preview = page.getByRole("article", { name: "Client brief" });
  await expect(preview).toContainText("Please confirm the first release.");
  await expect(preview).not.toContainText("Around ₹20,000");
  await button("Back to brief").click();
  await expect(page.getByLabel("Project brief", { exact: true })).toHaveValue(
    "Please confirm the first release.",
  );
});

test("Preview and undo reply changes without losing an edited checklist", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Brief").click();
  await btn("Edit checklist").click();
  await page.getByLabel("Deliverables checklist").fill("Review size guide");
  await btn("Done editing").click();
  await page.getByRole("checkbox", { name: "Review size guide" }).check();
  await btn("Review").click();
  await btn("Add client reply").click();
  await btn("Use sample reply").click();
  await btn("Review changes").click();
  const diff = page.getByRole("region", { name: "Brief changes" });
  await expect(diff).toHaveCount(0);
  const size = page.getByRole("checkbox", { name: /Product count/ });
  await size.check();
  await expect(diff).toContainText("List 12 shirts.");
  await expect(diff).toContainText("Review size guide");
  await expect(diff).not.toContainText("No online payments");
  await size.uncheck();
  await expect(diff).toHaveCount(0);
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await expect(diff).toContainText("No online payments");
  await expect(diff).toContainText("selected shirt and size");
  await btn("Apply changes (4)").click();
  await expect(page.getByLabel("6 of 8 decisions confirmed")).toBeVisible();
  await btn("Undo reply").click();
  await expect(page.getByLabel("3 of 8 decisions confirmed")).toBeVisible();
  await btn("Brief").click();
  await expect(
    page.getByRole("checkbox", { name: "Review size guide" }),
  ).toBeChecked();
  await expect(btn("Undo reply")).toHaveCount(0);
});

test("An exclusion removes conflicting work from the brief until resolved", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("New request").click();
  await page
    .getByLabel("Client message")
    .fill("Build a website with Stripe checkout. Launch by 04/05/2027.");
  await btn("Review request").click();
  await btn("Add client reply").click();
  await page
    .getByLabel("Client reply", { exact: true })
    .fill("No online payments.");
  await btn("Review changes").click();
  await page.getByRole("checkbox", { name: /Exclude from work/ }).check();
  await expect(
    page.getByRole("region", { name: "Brief changes" }),
  ).toContainText("Reopened · Main feature, Order method");
  await btn("Apply changes (1)").click();
  await expect(page.getByText("Conflicting instructions")).toBeVisible();
  await btn("Order method").click();
  await page.getByLabel("Decision status").selectOption("Confirmed");
  await expect(btn("Save decision")).toBeDisabled();
  await page.getByLabel("Decision wording").fill("WhatsApp only");
  await btn("Save decision").click();
  await expect(btn("Undo reply")).toHaveCount(0);
  await btn("Brief").click();
  await expect(page.locator(".deliverables")).not.toContainText(
    /Stripe|checkout/i,
  );
  await btn("Client preview").click();
  const paper = page.getByRole("article", { name: "Client brief" });
  await expect(paper).toContainText("WhatsApp only");
  await expect(paper).toContainText("No online payments");
  await expect(paper).toContainText("write out the month");
  await expect(paper).not.toContainText("Stripe");
});

test("A baseline compares approved changes, survives refresh and can be replaced explicitly", async ({
  page,
}) => {
  const btn = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const dialog = page.getByRole("dialog");
  await btn(/^Save baseline/).click();
  await expect(dialog).toContainText("₹20,000");
  await expect(dialog).not.toContainText("ASAP");
  await dialog.getByRole("button", { name: "Save baseline" }).click();
  await btn("Add client reply").click();
  await btn("Use sample reply").click();
  await btn("Review changes").click();
  for (const box of await dialog.getByRole("checkbox").all()) await box.check();
  await btn("Apply changes (4)").click();
  await btn(/4 changes since baseline/).click();
  await expect(dialog).toContainText("No online payments");
  await btn("Copy client update").click();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain("WhatsApp");
  expect(message).toContain("12 shirts");
  expect(message).not.toMatch(/ASAP|modern|20,000/);
  await btn("Close dialog").click();
  await btn("Undo reply").click();
  await expect(btn(/^View baseline/)).toBeVisible();
  await page.locator(".decision").filter({ hasText: "Budget" }).click();
  await page.getByRole("textbox", { name: "Decision wording" }).fill("₹35,000");
  await btn("Save decision").click();
  await page.reload();
  await btn("Brief").click();
  await btn(/1 change since baseline/).click();
  await expect(dialog).toContainText("Previously · Around ₹20,000");
  await expect(dialog).toContainText("₹35,000");
  await btn("Replace baseline").click();
  await btn("Cancel").click();
  await expect(dialog).toContainText("Previously · Around ₹20,000");
  await btn("Replace baseline").click();
  await btn("Confirm replacement").click();
  await btn(/^View baseline/).click();
  await expect(dialog).toContainText("₹35,000");
  await expect(dialog).not.toContainText("20,000");
});

test("Editing the request keeps the baseline while a new project clears it and flags impossible dates", async ({
  page,
}) => {
  const btn = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  await btn(/^Save baseline/).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save baseline" })
    .click();
  await btn("Edit").click();
  await page
    .getByRole("textbox", { name: "Client message" })
    .fill("Build a store website. Budget $1000.");
  await btn("Review request").click();
  await expect(btn(/changes since baseline/)).toBeVisible();
  await btn("New request").click();
  await page
    .getByLabel("Client message")
    .fill("A site for a clinic. Launch June 31.");
  await expect(page.getByRole("dialog")).toContainText(
    "baseline will stay in Projects",
  );
  await btn("Review request").click();
  await expect(btn(/^Save baseline/)).toBeVisible();
  await expect(btn(/changes since baseline/)).toHaveCount(0);
  await btn("Brief").click();
  await expect(page.locator(".summary")).not.toContainText("June 31");
  await btn("Client preview").click();
  const doc = page.getByRole("article", { name: "Client brief" });
  await expect(doc).toContainText("not a valid calendar date");
  await expect(doc).not.toContainText(/baseline|₹20,000/);
});

test("Choose a cited launch date, cancel it, then save and export the agreed date", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Switch sample project").click();
  await page.getByText("Dental clinic", { exact: true }).click();
  await btn("Review request").click();
  const date = page.locator(".decision").filter({ hasText: "Launch date" });
  await date.click();
  const dialog = page.getByRole("dialog");
  const options = dialog.getByRole("group", {
    name: "Options from the client",
  });
  await expect(options.getByRole("button")).toHaveCount(2);
  await btn("March 10").click();
  await expect(dialog.locator("mark")).toHaveText("March 10");
  await expect(page.getByLabel("Decision status")).toHaveValue("Confirmed");
  await btn("Close dialog").click();
  await expect(date).toContainText("Unclear");
  await date.click();
  await btn("March 10").click();
  await btn("Save decision").click();
  await page.reload();
  await expect(date).toContainText("March 10");
  await expect(date).not.toContainText("March 5");
  await btn("Brief").click();
  await btn("Client preview").click();
  const preview = page.getByRole("article", { name: "Client brief" });
  await expect(preview).toContainText("March 10");
  await expect(preview).not.toContainText("March 5");
});
test("Payment choices respect exclusions, page ranges stay open and unchanged decisions keep edits", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("New request").click();
  await page
    .getByLabel("Client message")
    .fill(
      "We need a website. Use Stripe or PayPal. No Stripe. Budget 20,000 to 30,000 INR. We need 5-10 pages.",
    );
  await btn("Review request").click();
  const flow = page.locator(".decision").filter({ hasText: "User journey" });
  await expect(flow).toContainText("Stripe / PayPal");
  await flow.click();
  const choices = page.getByRole("group", { name: "Options from the client" });
  await choices.getByRole("button", { name: "Stripe" }).click();
  await expect(btn("Save decision")).toBeDisabled();
  await choices.getByRole("button", { name: "PayPal" }).click();
  await btn("Save decision").click();
  await btn("Brief").click();
  await expect(page.locator(".summary")).toContainText("20,000 to 30,000 INR");
  await expect(page.locator(".summary")).toContainText("PayPal");
  await expect(page.locator(".summary")).not.toContainText("Stripe");
  await btn("Edit checklist").click();
  await page
    .getByRole("textbox", { name: "Deliverables checklist" })
    .fill("My custom task");
  await btn("Done editing").click();
  await page.getByRole("checkbox", { name: "My custom task" }).check();
  await btn("Review").click();
  await page.locator(".decision").filter({ hasText: "Budget" }).click();
  await btn("Save decision").click();
  await btn("Brief").click();
  await expect(
    page.getByRole("checkbox", { name: "My custom task" }),
  ).toBeChecked();
  await btn("Client preview").click();
  const doc = page.getByRole("article", { name: "Client brief" });
  await expect(doc).toContainText("5-10 pages");
  await expect(doc).not.toContainText("write out the month");
});
