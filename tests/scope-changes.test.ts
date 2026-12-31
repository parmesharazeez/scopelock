import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  brief,
  info,
  reconcileExclusions,
  sample,
  sampleReply,
  sentences,
} from "../lib/scope";
import { previewReply } from "../lib/reply";

for (const text of [
  "Build a website with Stripe checkout. No online payments.",
  "No online payments. Build a website with Razorpay checkout.",
  "Build a website with PayPal checkout but no online payments.",
]) {
  test("Conflicting payment instructions stay out of tasks · " + text, () => {
    const result = analyze(text);
    for (const field of [result.items.feature, result.items.flow]) {
      assert.equal(field.status, "Unclear");
      assert.match(field.conflict!, /no online payments/i);
      assert.ok(text.includes(field.source));
      assert.ok(field.source.includes(field.quote));
    }
    assert.deepEqual(brief(result).tasks, ["Build the website."]);
    assert.match(info(result.items).questions.flow, /keep it out of scope/);
  });
}
test("An exclusion does not override an unrelated booking method", () => {
  const result = analyze("Booking site. Use Calendly. No online payments.");
  assert.equal(result.items.flow.status, "Confirmed");
  assert.equal(result.items.flow.value, "Calendly");
});
test("Keep positive work and the exclusion separate inside a sentence", () => {
  const result = analyze(
    "We need a clothing website with online ordering without checkout. A site with no login.",
  );
  assert.equal(result.items.feature.status, "Confirmed");
  assert.deepEqual(result.exclusions, ["without checkout", "no login"]);
  assert.equal(
    analyze("We need a site with no login.").items.project.status,
    "Confirmed",
  );
});
test("Unit prices never displace an explicit project budget", () => {
  for (const text of [
    "Each shirt costs ₹799. Budget: ₹32,000.",
    "Budget: ₹32,000. 25 products at ₹499 each.",
    "25 shirts at ₹799 each, our budget is ₹32,000.",
  ]) {
    const { items } = analyze(text);
    assert.equal(items.budget.status, "Confirmed");
    assert.equal(items.budget.value, "₹32,000");
    assert.equal(items.budget.quote, "₹32,000");
  }
  const only = analyze("A shirt costs ₹799 each.");
  assert.equal(only.items.budget.status, "Unclear");
  assert.match(info(only.items).questions.budget, /unit price/);
});
test("Budget labels, Rs. amounts, and source numbering", () => {
  const msg = "We need a website for our café. Budget Rs. 30,000.";
  assert.equal(sentences(msg).length, 2);
  const { items } = analyze(msg);
  assert.equal(items.project.value, "Café website");
  assert.equal(items.budget.quote, "Rs. 30,000");
  assert.equal(items.budget.source, "Budget Rs. 30,000.");
  assert.equal(analyze("Budget: 25000.").items.budget.value, "25000");
});
test("A count isn't part of the project title", () => {
  const review = analyze("Need an online store for 12 shirts.");
  assert.equal(review.items.project.value, "Online store");
  assert.deepEqual(brief(review).tasks, [
    "Build the online store.",
    "List 12 shirts.",
  ]);
});
test("Ask for the month when a date has two plausible meanings", () => {
  for (const date of ["03/04/2027", "5-6", "04/07"]) {
    const result = analyze("Please launch by " + date + ".");
    assert.equal(result.items.date.status, "Unclear");
    assert.match(info(result.items).questions.date, /write out the month/);
    assert.doesNotMatch(brief(result).body, /Launch date/);
  }
  assert.equal(analyze("Launch June 2027.").items.date.status, "Unclear");
  assert.equal(
    analyze("Launch no later than March 15.").items.date.status,
    "Confirmed",
  );
  assert.equal(analyze("Launch 2027-03-04.").items.date.status, "Confirmed");
});
test("Unready assets remain a question rather than excluded work", () => {
  const result = analyze(
    "A website with a gallery, no blog. I don't have photos yet.",
  );
  assert.deepEqual(result.exclusions, ["no blog"]);
  assert.equal(result.items.content.status, "Unclear");
  assert.equal(result.items.project.status, "Confirmed");
});
test("Compare approved changes with the current checklist without mutating either request", () => {
  const original = analyze(sample);
  const reply = analyze(sampleReply);
  const diff = previewReply(
    original,
    reply,
    ["flow", "size", "content", "ex0"],
    brief(original).tasks,
  );
  assert.equal(diff.confirmed, 6);
  assert.equal(diff.added.length, 3);
  assert.deepEqual(diff.removed, ["Implement online ordering."]);
  assert.deepEqual(diff.excluded, ["No online payments"]);
  assert.deepEqual(brief(original).open.length, 5);
  assert.deepEqual(original.exclusions, []);
  const partial = previewReply(
    original,
    reply,
    ["size"],
    brief(original).tasks,
  );
  assert.equal(partial.confirmed, 4);
  assert.deepEqual(partial.added, ["List 12 shirts."]);
  assert.deepEqual(partial.excluded, []);
});
test("An approved exclusion reopens impacted work and removing it requires confirmation", () => {
  const original = analyze("Build a website with Stripe checkout.");
  const reply = analyze("No online payments.");
  const impact = previewReply(original, reply, ["ex0"], brief(original).tasks);
  assert.deepEqual(impact.reopened, ["feature", "flow"]);
  assert.equal(impact.confirmed, 1);
  assert.match(impact.removed.join(" "), /checkout/i);
  const corrected = reconcileExclusions({ ...impact.scope, exclusions: [] });
  assert.equal(corrected.items.flow.status, "Unclear");
  assert.equal(corrected.items.flow.conflict, undefined);
  assert.equal(original.items.flow.status, "Confirmed");
});
test("A later reply cannot silently restore a previously excluded payment method", () => {
  const original = analyze("Website. No online payments.");
  const reply = analyze("Use Stripe checkout.");
  const impact = previewReply(
    original,
    reply,
    ["flow", "feature"],
    brief(original).tasks,
  );
  assert.equal(impact.scope.items.flow.status, "Unclear");
  assert.equal(impact.scope.items.feature.status, "Unclear");
  assert.deepEqual(impact.added, []);
});
test("Invalid dates stay out of confirmed scope", () => {
  for (const date of ["2027-02-29", "2027-13-02", "17/19/2027", "00/12/2027"])
    assert.equal(
      analyze("Launch by " + date + ".").items.date.status,
      "Unclear",
      date,
    );
  assert.equal(analyze("Launch by 2028-02-29.").items.date.status, "Confirmed");
});

test("Month length and leap years apply to named and regional launch dates", () => {
  for (const date of [
    "31 Apr 2027",
    "Feb 29, 2027",
    "31/04/2027",
    "02/29/2027",
    "June 31",
    "04-31-27",
    "April 31st",
    "29th February 2100",
  ]) {
    const review = analyze("Launch by " + date + ".");
    assert.equal(review.items.date.status, "Unclear", date);
    assert.match(
      info(review.items).questions.date,
      /not a valid calendar date/,
      date,
    );
    assert.doesNotMatch(brief(review).body, /Launch date/);
  }
  for (const date of [
    "29 February 2028",
    "Feb 29",
    "March 1st, 2027",
    "30/04/2027",
    "02/29/2028",
    "11/11",
    "2028-02-29",
    "15th August 2027",
  ])
    assert.equal(
      analyze("Launch by " + date + ".").items.date.status,
      "Confirmed",
      date,
    );
});
