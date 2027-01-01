import test from "node:test";
import assert from "node:assert/strict";
import { analyze, brief, info, canSelectOption } from "../lib/scope";
import { examples } from "../lib/examples";
import { verify } from "../lib/verify";

test("Page and product ranges never become deadlines or fixed counts", () => {
  for (const phrase of [
    "5-10 pages",
    "15–20 products",
    "3 to 5 pages",
    "up to 20 products",
  ]) {
    const review = analyze("Build a website with " + phrase + ".");
    assert.equal(review.items.date.status, "Missing");
    assert.equal(review.items.size.status, "Unclear");
    assert.equal(review.items.size.quote, phrase);
    assert.ok(info(review.items).questions.size.toLowerCase().includes(phrase));
    assert.deepEqual(brief(review).tasks, ["Build the website."]);
  }
  assert.equal(analyze("5-10 pages by March 2.").items.date.value, "March 2");
});
test("Preserve both budget endpoints with currency on either side", () => {
  for (const phrase of [
    "20,000 to 30,000 INR",
    "20–30k",
    "₹20k to ₹30k",
    "between ₹10,000 and 15,000",
    "₹10-15k",
    "20,000 – 30,000",
    "between 20,000 and 30,000 INR",
  ]) {
    const result = analyze("Budget " + phrase + ".");
    assert.equal(result.items.budget.quote, phrase);
    assert.equal(result.items.budget.status, "Confirmed");
    assert.equal(result.items.date.status, "Missing");
  }
  assert.equal(
    analyze("Budget ₹20,000 and 100 products.").items.budget.value,
    "₹20,000",
  );
});
test("A time range prompts for a date while a style link keeps its original case", () => {
  const result = analyze(
    "Launch in 2-3 weeks. Style like https://example.org/03/04/ShowCase.",
  );
  assert.equal(result.items.style.value, "https://example.org/03/04/ShowCase");
  assert.equal(result.items.date.quote, "in 2-3 weeks");
  assert.equal(result.items.date.status, "Unclear");
  assert.match(info(result.items).questions.date, /exact launch date/);
});
test("Competing methods retain the cited choices after a Gemini check", () => {
  for (const pair of [
    ["Stripe", "PayPal"],
    ["WhatsApp", "Razorpay"],
    ["Calendly", "Google Calendar"],
  ]) {
    const result = verify("Use " + pair.join(" or ") + ".", [
      { field: "flow", quote: pair[0], sentence: 1 },
    ]);
    assert.equal(result.items.flow.status, "Unclear");
    assert.deepEqual(
      result.items.flow.options?.map((o) => o.quote),
      pair,
    );
    for (const word of pair)
      assert.ok(info(result.items).questions.flow.includes(word));
    assert.deepEqual(brief(result).tasks, []);
  }
  assert.equal(analyze("Pay online via UPI.").items.flow.value, "UPI");
  assert.equal(
    analyze("Use WhatsApp instead of Stripe.").items.flow.value,
    "WhatsApp",
  );
});
test("The dental sample offers the two actual dates and rejects an invalid quick choice", () => {
  const result = analyze(examples[1].text);
  assert.deepEqual(
    result.items.date.options?.map((o) => o.quote),
    ["March 5", "March 10"],
  );
  assert.equal(canSelectOption("date", "Feb 29, 2027"), false);
  assert.equal(canSelectOption("date", "03/04/2027"), false);
  assert.equal(canSelectOption("date", "March 10"), true);
});
test("A gallery request is separate from asset supply and form delivery", () => {
  const result = analyze(
    "A 5-page portfolio website with a photo gallery and contact form. I will provide the images.",
  );
  assert.equal(result.items.content.value, "Client supplies the images");
  assert.deepEqual(brief(result).tasks, [
    "Build the portfolio website.",
    "Include 5 pages with the client’s images.",
    "Implement photo gallery.",
    "Build and test the contact form.",
  ]);
  const store = analyze("An online store with 5 pages.");
  assert.equal(info(store.items).labels.size, "Project size");
  assert.ok(brief(store).tasks.includes("Include 5 pages."));
});
