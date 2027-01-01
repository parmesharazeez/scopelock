import { test, expect, type Page } from "@playwright/test";
import { makeCode } from "../lib/sync";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
test("Google account restores projects in a second browser and isolates guest and signed-out data", async ({
  browser,
  page,
  baseURL,
}) => {
  const second = await browser.newPage({
    baseURL,
    viewport: page.viewportSize()!,
  });
  const account = { id: "first", email: "demo@example.org", key: makeCode() };
  let data: string | undefined;
  for (const p of [page, second]) {
    let signed = false;
    await p.route("**/api/analyze", (r) =>
      r.fulfill({ json: { available: false } }),
    );
    await p.route("https://accounts.google.com/gsi/client", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: `let result;window.google={accounts:{id:{
 initialize({callback}){result=callback},disableAutoSelect(){},
 renderButton(host){const btn=document.createElement('button');btn.textContent='Test Google sign-in';btn.onclick=()=>result({credential:"demo"});host.append(btn)}
 }}}`,
      }),
    );
    await p.route("**/api/account", (r) => {
      const method = r.request().method();
      if (method === "DELETE") signed = false;
      if (method === "POST") {
        if (r.request().postDataJSON().challenge)
          return r.fulfill({ json: { nonce: "test", clientId: "scope" } });
        signed = true;
      }
      return r.fulfill({
        json: { enabled: true, account: signed ? account : null },
      });
    });
    await p.route("**/api/projects", (r) => {
      const req = r.request();
      expect(signed).toBe(true);
      expect(req.headers()["x-scopelock-account"]).toBe(account.id);
      expect(req.headers().authorization).toBeUndefined();
      const payload = req.postDataJSON();
      if (payload.data) data = payload.data;
      return r.fulfill({
        json: data ? { revision: "version", data } : { empty: true },
      });
    });
    await p.goto("./dashboard");
  }
  await click(page, "Rename project");
  await page.getByLabel("Project name").fill("Guest request");
  await click(page, "Save name");
  await click(page, "Sign in");
  const copy = page.getByRole("checkbox", { name: /Copy 1 project/ });
  await expect(copy).not.toBeChecked();
  await copy.check();
  await click(page, "Test Google sign-in");
  await expect(page.locator("footer")).toContainText("Projects synced");
  expect(data).toBeTruthy();
  await click(page, "Rename project");
  await page.getByLabel("Project name").fill("Account work");
  await click(page, "Save name");
  await expect(page.locator("footer")).toContainText("Projects synced");
  expect(data).not.toContain("Account work");
  await click(second, "Sign in");
  await click(second, "Test Google sign-in");
  await expect(second.locator(".title h1")).toHaveText("Account work");
  await second.reload();
  await expect(second.locator(".title h1")).toHaveText("Account work");
  await click(second, "My account");
  await expect(second.getByText(account.email)).toBeVisible();
  await expect(button(second, "Show code")).toHaveCount(0);
  await click(second, "Sign out");
  await expect(button(second, "Sign in")).toBeVisible();
  await expect(second.locator(".title h1")).not.toHaveText("Account work");
  await second.close();
  await click(page, "My account");
  await click(page, "Sign out");
  await expect(page.locator(".title h1")).toHaveText("Guest request");
  await click(page, "Projects");
  await expect(button(page, "Open Account work")).toHaveCount(0);
});
