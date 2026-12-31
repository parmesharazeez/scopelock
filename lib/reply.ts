import { brief, keys, reconcileExclusions, type Analysis } from "./scope";

// Preview and application use the same proposed scope. A new exclusion can
// reopen a confirmed decision even if its original wording hasn't changed.
export function previewReply(
  current: Analysis,
  pending: Analysis,
  approved: string[],
  checklist: string[],
) {
  const items = { ...current.items };
  for (const key of keys) {
    if (approved.includes(key)) items[key] = pending.items[key];
  }
  const excluded = pending.exclusions.filter((_, i) =>
    approved.includes("ex" + i),
  );
  const scope = reconcileExclusions({
    items,
    exclusions: [...current.exclusions, ...excluded],
  });
  const { tasks, open } = brief(scope);
  const reopened = open.filter((k) => current.items[k].status === "Confirmed");
  const blocked = keys.filter(
    (k) =>
      scope.items[k].conflict &&
      !reopened.includes(k) &&
      (approved.includes(k) ||
        scope.items[k].conflict !== current.items[k].conflict),
  );
  return {
    scope,
    blocked,
    confirmed: keys.length - open.length,
    reopened,
    excluded,
    added: tasks.filter((t) => !checklist.includes(t)),
    removed: checklist.filter((t) => !tasks.includes(t)),
  };
}
