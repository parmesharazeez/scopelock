import { test, expect, type Page } from "@playwright/test";
import { verify } from "../lib/verify";
import { examples } from "../lib/examples";

const bakery = examples.find((ex) => ex.name === "Bakery")!.text;
const reply = "Let customers upload a sketch.";
const buttons = (page: Page) => (name: string) =>
  page.getByRole("button", { name, exact: true });
async function mockReview(page: Page, status = 200) {
  const posts: unknown[] = [];
  await page.route("**/api/analyze", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { available: true } });
    const body = route.request().postDataJSON();
    posts.push(body);
    if (status !== 200)
      return route.fulfill({ status, json: { error: "quota" } });
    return route.fulfill({
      json: verify(
        body.text,
        body.text.startsWith(bakery)
          ? [{ sentence: 2, field: "feature", quote: "design a custom cake" }]
          : [{ sentence: 1, field: "flow", quote: "upload a sketch" }],
      ),
    });
  });
  return posts;
}
test("Gemini checks submitted requests, edits and replies once per review", async ({
  page,
}) => {
  const posts = await mockReview(page);
  await page.goto("./dashboard?new=1");
  const btn = buttons(page);
  const toggle = page.getByRole("checkbox", { name: "Review with Gemini" });
  await expect(toggle).toBeChecked();
  await page.getByLabel("Client message").fill(bakery);
  await expect(btn("Review request")).toHaveAccessibleDescription(
    /goes to Google/,
  );
  expect(posts).toHaveLength(0);
  await btn("Review request").click();
  await expect(page.getByText("Gemini checked")).toBeVisible();
  await expect(
    page.locator(".decision").filter({ hasText: "Main feature" }),
  ).toContainText(/design a custom cake.*Unclear/);
  expect(posts).toEqual([{ text: bakery, consent: true }]);
  await btn("Edit").click();
  await expect(toggle).toBeChecked();
  const edit = bakery + " Launch March 1.";
  await page.getByLabel("Client message").fill(edit);
  await btn("Review request").click();
  await expect(page.getByText("Gemini checked")).toBeVisible();
  expect(posts).toEqual([
    { text: bakery, consent: true },
    { text: edit, consent: true },
  ]);
  await btn("Add client reply").click();
  await expect(toggle).toBeChecked();
  const field = page.getByRole("textbox", {
    name: "Client reply",
    exact: true,
  });
  const dialog = page.getByRole("dialog");
  await field.fill(reply);
  await expect(btn("Review changes")).toHaveAccessibleDescription(
    /only this reply goes to Google/,
  );
  expect(posts).toHaveLength(2);
  await btn("Review changes").click();
  await expect(dialog).toContainText("Checked with Gemini");
  await expect(dialog).toContainText("Gemini suggestion");
  expect(posts[2]).toEqual({ text: reply, consent: true });
  const change = dialog.getByRole("checkbox", { name: /upload a sketch/ });
  await expect(change).not.toBeChecked();
  await change.check();
  await expect(btn("Apply changes (1)")).toBeVisible();
  await btn("Back").click();
  await field.fill(reply + " No online payments.");
  await btn("Review changes").click();
  await expect(change).not.toBeChecked();
  await expect(btn("Save reply only")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Gemini checked")).toBeVisible();
  expect(posts).toHaveLength(4);
});
test("Gemini opt-out stays in the tab through editing, reload and new requests", async ({
  page,
}) => {
  const posts = await mockReview(page);
  await page.goto("./dashboard");
  const btn = buttons(page);
  await btn("New request").click();
  const toggle = page.getByRole("checkbox", { name: "Review with Gemini" });
  await toggle.uncheck();
  await page.getByLabel("Client message").fill(bakery);
  await btn("Review request").click();
  await expect(
    page.locator(".decision").filter({ hasText: "Main feature" }),
  ).toContainText("Missing");
  await btn("Add client reply").click();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await toggle.uncheck();
  await page
    .getByRole("textbox", { name: "Client reply", exact: true })
    .fill(reply);
  await btn("Review changes").click();
  await expect(page.getByRole("dialog")).toContainText("Local review");
  await page.reload();
  await btn("Add client reply").click();
  await expect(toggle).not.toBeChecked();
  await btn("Close dialog").click();
  await btn("Edit").click();
  await expect(toggle).not.toBeChecked();
  await page.reload();
  await btn("New request").click();
  await expect(toggle).not.toBeChecked();
  expect(posts).toHaveLength(0);
});
test("Gemini quota failure falls back to the submitted local request", async ({
  page,
}) => {
  const posts = await mockReview(page, 429);
  const btn = buttons(page);
  await page.goto("./dashboard?new=1");
  await page.getByLabel("Client message").fill(bakery);
  await btn("Review request").click();
  await expect(btn("Retry Gemini")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  await expect(
    page.locator(".decision").filter({ hasText: "Budget" }),
  ).toContainText("₹25,000");
  expect(posts).toHaveLength(1);
  await btn("Add client reply").click();
  await btn("Use sample reply").click();
  await btn("Review changes").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Gemini limit reached · Local review");
  await expect(
    dialog.getByRole("checkbox", { name: /Exclude from work/ }),
  ).not.toBeChecked();
  expect(posts).toHaveLength(2);
});
test("Gemini availability failure leaves local review usable", async ({
  page,
}) => {
  let sent = 0;
  await page.route("**/api/analyze", (route) => {
    if (route.request().method() === "POST") sent++;
    return route.abort();
  });
  await page.goto("./dashboard?new=1");
  await expect(page.getByRole("dialog")).toContainText(
    "Local review runs in this browser",
  );
  await page.getByLabel("Client message").fill(bakery);
  await buttons(page)("Review request").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  expect(sent).toBe(0);
});
