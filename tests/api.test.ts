import test from "node:test";
import assert from "node:assert/strict";
import { createLimiter } from "../lib/limits";
import { POST } from "../app/api/analyze/route";
test("Instance cap and per-visitor allowance both reset after one minute", () => {
  const allow = createLimiter();
  for (let i = 0; i < 8; i++) assert.ok(allow("visitor", 1));
  assert.equal(allow("visitor", 2), false);
  for (let i = 0; i < 32; i++) assert.ok(allow("other" + i, 5));
  assert.equal(allow("new", 10), false);
  assert.ok(allow("visitor", 60001));
});
test("Only opted-in reviews contact the model and bad quotes never get through", async (t) => {
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "mock-only";
  t.after(() => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  });
  const req = (consent: boolean) =>
    new Request("https://example.org/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent, text: "We want a sizing quiz." }),
    });
  const model = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify([
                  {
                    field: "feature",
                    quote: "not in the request",
                    sentence: 1,
                  },
                ]),
              },
            ],
          },
        },
      ],
    }),
  );
  assert.equal((await POST(req(false))).status, 400);
  assert.equal(model.mock.callCount(), 0);
  assert.equal((await POST(req(true))).status, 503);
  model.mock.mockImplementation(async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify([
                  { field: "feature", quote: "sizing quiz", sentence: 1 },
                ]),
              },
            ],
          },
        },
      ],
    }),
  );
  const result = await (await POST(req(true))).json();
  assert.equal(result.items.feature.status, "Unclear");
  assert.equal(result.items.feature.quote, "sizing quiz");
  model.mock.mockImplementation(
    async () => new Response(null, { status: 429 }),
  );
  assert.equal((await POST(req(true))).status, 429);
});
