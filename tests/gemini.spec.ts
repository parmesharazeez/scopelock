import { test, expect, type Page } from "@playwright/test";
import { verify } from "../lib/verify";
import { examples } from "../lib/examples";

const bakery = examples.find((ex) => ex.name === "Bakery")!.text;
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
      json: verify(body.text, [
        { sentence: 2, field: "feature", quote: "design a custom cake" },
      ]),
    });
  });
  return posts;
}
test("Gemini checks submitted requests and edits once and does not automatically send replies", async ({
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
  await expect(
    page.getByRole("checkbox", { name: "Check this reply with Gemini" }),
  ).not.toBeChecked();
  await page
    .getByLabel("Client reply", { exact: true })
    .fill("I will send images.");
  await btn("Review changes").click();
  await expect(page.getByRole("dialog")).toContainText("Local review");
  await page.reload();
  await expect(page.getByText("Gemini checked")).toBeVisible();
  expect(posts).toHaveLength(2);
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
