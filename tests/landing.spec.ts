import { test, expect } from "@playwright/test";
test("The homepage explains scope and compares two builds without posting a message", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/analyze")) requests.push(req.method());
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Turn client chats",
  );
  await expect(page.getByLabel("3 of 8 decisions confirmed")).toHaveCount(0);
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await page.getByRole("link", { name: "See an example" }).click();
  await expect(page).toHaveURL(/#example$/);
  await page.getByRole("button", { name: "Website checkout" }).click();
  await expect(
    page.getByText("Build a cart with shirt and size selection."),
  ).toBeVisible();
  await expect(page.getByText("Excluded · WhatsApp ordering")).toBeVisible();
  await page.getByRole("button", { name: "WhatsApp orders" }).click();
  await expect(
    page.getByText("Open WhatsApp with the selected details."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to top" }).click();
  if (page.viewportSize()!.width <= 720)
    await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "FAQ" }).click();
  await page.getByText("Where does my client’s message go?").click();
  await expect(page.getByText(/Projects save automatically in this browser/)).toBeVisible();
  expect(requests).toEqual([]);
});
test("Start a review, visit home, resume work and cancel a fresh request safely", async ({
  page,
}) => {
  // Keep unrelated journeys deterministic and avoid using live provider quota.
  await page.route("**/api/analyze", (route) =>
    route.fulfill({ json: { available: false } }),
  );
  await page.goto("./");
  const link = (name: string) =>
    page.getByRole("link", { name, exact: true }).first();
  await link("Review a request").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByLabel("Client message")
    .fill("We need a website for our bakery. Budget $1000.");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  await link("ScopeLock home").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Turn client chats",
  );
  await link("Open dashboard").click();
  await expect(page).toHaveURL(/\/dashboard\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  await link("ScopeLock home").click();
  await link("Review a request").click();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bakery website",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
