import { test, expect, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { analyze, sample } from "../lib/scope";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
async function start(page: Page) {
  await page.route("**/api/analyze", (route) =>
    route.fulfill({ json: { available: false } }),
  );
  await page.goto("./dashboard");
  await expect(page.locator("footer")).toContainText(
    /Sample project|Saved in this browser|Projects synced/,
  );
}
async function rename(page: Page, name: string) {
  await click(page, "Rename project");
  await page.getByLabel("Project name").fill(name);
  await click(page, "Save name");
  await expect(page.locator(".title h1")).toHaveText(name);
}
test("Closed tabs restore the latest project, and new requests preserve previous work", async ({
  page,
  context,
}) => {
  await start(page);
  await rename(page, "Clothing studio");
  await click(page, "Brief");
  await click(page, "Edit brief");
  await page.getByLabel("Project brief", { exact: true }).fill("A saved brief");
  await click(page, "New request");
  await page
    .getByLabel("Client message")
    .fill("We need a website for a bakery.");
  await click(page, "Review request");
  await rename(page, "Bakery");
  await page.close();
  const next = await context.newPage();
  await start(next);
  await expect(next.locator(".title h1")).toHaveText("Bakery");
  await click(next, "Projects");
  await click(next, "Open Clothing studio");
  await click(next, "Brief");
  await click(next, "Edit brief");
  await expect(next.getByLabel("Project brief", { exact: true })).toHaveValue(
    "A saved brief",
  );
  await click(next, "Projects");
  await click(next, "Delete Bakery");
  await click(next, "Delete project");
  await next.reload();
  await click(next, "Projects");
  await expect(button(next, "Open Bakery")).toHaveCount(0);
  await expect(button(next, "Open Clothing studio")).toBeVisible();
});
test("Existing tab data migrates once and a downloaded project can be restored after deletion", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(
    (p) => sessionStorage.setItem("scopelock:tab:v1", JSON.stringify(p)),
    {
      ...analyze(sample),
      title: "Legacy",
      demo: true,
      request: sample,
      questions: {},
      checked: [],
      replies: [],
    },
  );
  await page.reload();
  await expect(page.locator(".title h1")).toHaveText("Legacy");
  await page.reload();
  await click(page, "Projects");
  await expect(button(page, "Open Legacy")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await click(page, "Back up current");
  const file = await download;
  const buf = await readFile(await file.path());
  await click(page, "Delete Legacy");
  await click(page, "Delete project");
  await expect(page.locator(".title h1")).not.toHaveText("Legacy");
  await click(page, "Projects");
  const input = page.getByLabel("Import project file");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByText(/Choose a valid ScopeLock/)).toBeVisible();
  await input.setInputFiles({
    name: file.suggestedFilename(),
    mimeType: "application/json",
    buffer: buf,
  });
  await expect(page.locator(".title h1")).toHaveText("Legacy");
});
test("Cloud sync pairs browsers, retries stale writes, preserves offline edits and disconnects", async ({
  browser,
  page,
  baseURL,
}) => {
  const peer = await browser.newPage({
    baseURL,
    viewport: page.viewportSize()!,
  });
  let saved = "",
    revision = 0,
    credential = "",
    offline = false,
    stale = true;
  const mock = async (route: Route) => {
    const req = route.request(),
      auth = req.headers().authorization;
    const body = req.postDataJSON();
    if (offline) return route.fulfill({ status: 503 });
    if (!credential) credential = auth;
    if (auth !== credential) return route.fulfill({ status: 404 });
    if (body.data) {
      if (body.revision && stale) {
        stale = false;
        return route.fulfill({ status: 409 });
      }
      if (body.revision !== (revision ? String(revision) : null))
        return route.fulfill({ status: 409 });
      saved = body.data;
      revision++;
    }
    return route.fulfill({ json: { data: saved, revision: String(revision) } });
  };
  for (const p of [page, peer]) {
    await p.route("**/api/projects", mock);
    await start(p);
  }
  await rename(page, "Private scope");
  await click(page, "Projects");
  await click(page, "Sync devices");
  await click(page, "Create sync code");
  const code = await page.getByLabel("Private sync code").inputValue();
  expect(saved.length).toBeGreaterThan(20);
  expect(saved).not.toContain("Private scope");
  expect(credential).not.toContain(code.slice(4));
  await click(peer, "Projects");
  await click(peer, "Sync devices");
  await peer.getByLabel("Already have a code?").fill("invalid");
  await click(peer, "Connect device");
  await expect(peer.getByRole("dialog").getByRole("alert")).toContainText(
    "Check the sync code",
  );
  await peer.getByLabel("Already have a code?").fill(code);
  await click(peer, "Connect device");
  await click(peer, "Open Private scope");
  offline = true;
  await rename(peer, "Phone changes");
  await expect(peer.locator("footer")).toContainText("Retry sync");
  offline = false;
  await peer.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(peer.locator("footer")).toContainText("Projects synced");
  expect(stale).toBe(false);
  await click(page, "Sync now");
  await expect(page.locator(".title h1")).toHaveText("Phone changes");
  await click(peer, "Projects");
  await click(peer, "Sync devices");
  await click(peer, "Disconnect this browser");
  await click(peer, "Remove local copies");
  await peer.reload();
  await expect(peer.locator("footer")).toContainText("Sample project");
  await expect(peer.locator(".title h1")).not.toHaveText("Phone changes");
  await peer.close();
});
