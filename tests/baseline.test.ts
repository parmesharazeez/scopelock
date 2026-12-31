import test from "node:test";
import assert from "node:assert/strict";
import { analyze, sample, sampleReply, brief } from "../lib/scope";
import { snapshot, compareScope, scopeUpdate } from "../lib/baseline";
import { previewReply } from "../lib/reply";

test("A saved scope records confirmed decisions and exclusions without private notes or tentative values", () => {
  const project = {
    ...analyze(sample),
    replies: ["private note"],
    body: "custom wording",
    tasks: "draft",
  };
  const saved = snapshot(project);
  assert.deepEqual(Object.keys(saved.decisions), [
    "project",
    "feature",
    "budget",
  ]);
  assert.doesNotMatch(
    JSON.stringify(saved),
    /private|draft|modern|ASAP|custom wording/,
  );
  assert.deepEqual(compareScope(saved, project), []);
});
test("Changes accumulate across replies and disappear when the original decisions return", () => {
  const project = analyze(sample);
  const saved = snapshot(project);
  const first = previewReply(
    project,
    analyze(sampleReply),
    ["flow", "size", "content", "ex0"],
    brief(project).tasks,
  ).scope;
  const second = previewReply(
    first,
    analyze("Launch March 4."),
    ["date"],
    brief(first).tasks,
  ).scope;
  assert.deepEqual(
    compareScope(saved, first).map((c) => c.kind),
    ["Added", "Added", "Added", "Excluded"],
  );
  const summary = scopeUpdate("Store", compareScope(saved, second));
  assert.match(summary, /March 4/);
  assert.match(summary, /WhatsApp/);
  assert.match(summary, /No online payments/);
  assert.doesNotMatch(summary, /ASAP|modern|20,000/);
  assert.deepEqual(compareScope(saved, project), []);
});
test("Reopened decisions and removed exclusions cannot imply client approval", () => {
  const saved = snapshot(analyze("Budget $900. No login. Launch March 15."));
  const review = analyze("Budget $1200. Launch March 16 or March 20.");
  const changes = compareScope(saved, review);
  assert.deepEqual(
    changes.map((c) => c.kind),
    ["Changed", "Reopened", "Exclusion lifted"],
  );
  const summary = scopeUpdate("Website", changes);
  assert.match(summary, /\$900.*\$1200/);
  assert.match(summary, /reconfirm launch date.*March 15/);
  assert.doesNotMatch(summary, /March 16|March 20/);
  assert.match(summary, /No login.*confirm before adding/);
});
