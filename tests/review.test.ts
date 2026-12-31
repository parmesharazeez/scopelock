import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  brief,
  sample,
  sampleReply,
  keys,
  info,
  type Key,
  type Status,
} from "../lib/scope";
import { verify } from "../lib/verify";
const examples: [string, Partial<Record<Key, Status>>][] = [
  [
    sample,
    {
      project: "Confirmed",
      feature: "Confirmed",
      budget: "Confirmed",
      date: "Unclear",
      style: "Unclear",
      flow: "Missing",
      content: "Missing",
      size: "Missing",
    },
  ],
  [
    sampleReply,
    {
      flow: "Confirmed",
      content: "Confirmed",
      size: "Confirmed",
      feature: "Missing",
    },
  ],
  ["No online payments.", { feature: "Missing", flow: "Missing" }],
  [
    "A website with a contact form. Budget $750.",
    { project: "Confirmed", feature: "Confirmed", budget: "Confirmed" },
  ],
  ["Launch by March 5. Go live March 9.", { date: "Unclear" }],
  ["We might want checkout.", { feature: "Unclear", flow: "Unclear" }],
  ["Booking site. Use Calendly.", { project: "Confirmed", flow: "Confirmed" }],
  [
    "Need an online store with 50 products.",
    { project: "Confirmed", size: "Confirmed" },
  ],
  ["No deadline yet.", { date: "Missing" }],
  [
    "A professional landing page for our clinic.",
    { project: "Confirmed", style: "Unclear" },
  ],
  ["Need a site by 2027-06-18.", { project: "Confirmed", date: "Confirmed" }],
  ["We will provide the images and text.", { content: "Confirmed" }],
  ["Use Stripe or PayPal.", { flow: "Unclear" }],
  ["About 15 pages.", { size: "Unclear" }],
  ["Our budget is INR 30000.", { budget: "Confirmed" }],
  ["We need a portfolio gallery. No shopping cart.", { feature: "Confirmed" }],
  ["A blog with no checkout.", { flow: "Missing" }],
  ["Like https://example.org for the design.", { style: "Confirmed" }],
  ["We have no photos yet.", { content: "Unclear" }],
  [
    "WhatsApp only. No online payments.",
    { flow: "Confirmed", feature: "Missing" },
  ],
];
for (const [message, expected] of examples)
  test(message, () => {
    const { items } = analyze(message);
    for (const key of keys) {
      const item = items[key];
      if (expected[key]) assert.equal(item.status, expected[key], key);
      if (item.status === "Missing") assert.equal(item.source, "");
      else {
        assert.ok(item.source.includes(item.quote));
        for (const line of item.source.split("\n"))
          assert.ok(message.includes(line));
      }
    }
  });
test("The two builds stay hypothetical, and checkout comes before style", () => {
  const review = analyze(sample);
  assert.equal(info(review.items).pair?.length, 2);
  assert.equal(brief(review).open[0], "flow");
  assert.doesNotMatch(
    brief(review).tasks.join(" "),
    /whatsapp|checkout|ASAP|modern/i,
  );
});
test("No online payments stays out of deliverables", () => {
  const review = analyze(sample + " " + sampleReply);
  assert.equal(brief(review).open.length, 2);
  assert.deepEqual(review.exclusions, ["No online payments"]);
  assert.doesNotMatch(brief(review).tasks.join(" "), /payment/i);
  assert.match(brief(review).tasks.join(" "), /shirt and size/);
});
test("Date conflicts never enter the brief as confirmed", () => {
  const result = analyze("Launch March 5 or March 16.");
  assert.match(result.items.date.reason, /Multiple/);
  assert.doesNotMatch(brief(result).body, /March/);
});
test("Reject a source mismatch, malformed response or nonexistent sentence", () => {
  for (const data of [
    {},
    [{ field: "flow", sentence: 1, quote: "UPI" }],
    [{ field: "flow", sentence: 20, quote: "modern" }],
  ])
    assert.throws(() => verify(sample, data));
});
test("A valid quote taken out of context requires human review", () => {
  const text = "No online payments.";
  const result = verify(text, [
    { field: "feature", sentence: 1, quote: "online payments" },
  ]);
  assert.equal(result.items.feature.source, text);
  assert.equal(result.items.feature.status, "Unclear");
  assert.equal(brief(result).tasks.length, 0);
});
test("Blocking a feature after mentioning it prevents a commitment", () => {
  const review = analyze("I need a blog. No blog.");
  assert.equal(review.items.feature.status, "Unclear");
  assert.doesNotMatch(brief(review).tasks.join(" "), /blog/i);
});
