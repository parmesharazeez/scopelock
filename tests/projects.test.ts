import { syncRequest } from "../lib/sync-request";
import assert from "node:assert/strict";
import test from "node:test";
import { analyze, sample } from "../lib/scope";
import { entry, mergeProjects, readBackup, versions } from "../lib/projects";
import { makeCode, openVault } from "../lib/sync";
import { POST } from "../app/api/projects/route";

const project = {
  ...analyze(sample),
  request: sample,
  title: "Studio",
  replies: [],
  questions: {},
  checked: [],
  demo: false,
};
const first = entry(project),
  second = entry({ ...project, title: "Another" });
const edit = entry({ ...project, title: "Edited" }, first.id);
const base = versions([first]);
test("Independent changes merge, and deletions propagate in either direction", () => {
  assert.deepEqual(mergeProjects([first, second], [edit], base).records, [
    edit,
    second,
  ]);
  assert.deepEqual(mergeProjects([first, second], [], base).records, [second]);
  assert.deepEqual(mergeProjects([], [first, second], base).records, [second]);
  assert.deepEqual(mergeProjects([edit], [first], base).records, [edit]);
});
test("Concurrent edits or a deletion during an edit keep the changed work", () => {
  const other = entry({ ...project, title: "Phone" }, first.id);
  const { records, conflicts } = mergeProjects([edit], [other], base);
  assert.equal(conflicts, 1);
  assert.deepEqual(records[0], other);
  assert.equal(records[1].project.title, "Edited (conflict copy)");
  assert.notEqual(records[1].id, first.id);
  assert.equal(mergeProjects([edit], [], base).records.length, 1);
  assert.deepEqual(mergeProjects([], [other], base).records, [other]);
});
test("Only complete, versioned project backups can be imported", () => {
  const backup = (value: unknown) =>
    JSON.stringify({ format: "scopelock-1", project: value });
  assert.deepEqual(readBackup(backup(project)), project);
  assert.throws(() => readBackup(backup({ ...project, items: {} })));
  assert.throws(() => readBackup(JSON.stringify(project)));
});
test("Encrypted libraries can be reopened with the same code and reject unrelated codes", async () => {
  const code = makeCode(),
    writer = await openVault(code),
    reader = await openVault(code);
  const data = await writer.seal([first]);
  assert.notEqual(data, await writer.seal([first]));
  assert.deepEqual(await reader.unseal(data), [first]);
  await assert.rejects((await openVault(makeCode())).unseal(data));
  await assert.rejects(openVault("no"));
});
test("Sync requires same-origin requests, credentials and a valid encrypted payload", async () => {
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    POST(
      new Request("https://example.com/api/projects", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + "a".repeat(43),
          ...headers,
        },
        body: JSON.stringify(body),
      }),
    );
  assert.equal(
    (await post({}, { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.equal((await post({}, { authorization: "" })).status, 401);
  assert.equal((await post({ data: sample, revision: null })).status, 400);
  assert.equal(
    (await post({ data: "a".repeat(16) + "." + "a".repeat(24), revision: "*" }))
      .status,
    400,
  );
  assert.equal((await post({ path: "other" })).status, 400);
});

test("Compressed Vercel reads retain the same conditional write version", () => {
  const data = "a".repeat(16) + "." + "b".repeat(24);
  const original = '"44fceb2918057c096213fe755bd30ff1"';
  for (const revision of [original, "W/" + original]) {
    assert.deepEqual(syncRequest.parse({ data, revision }), {
      data,
      revision: original,
    });
  }
  assert.equal(syncRequest.safeParse({ data, revision: "W/*" }).success, false);
});
