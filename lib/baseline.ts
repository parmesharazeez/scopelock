import { info, keys, type Key, type Analysis } from "./scope";

export type Commitments = {
  decisions: Partial<Record<Key, { label: string; value: string }>>;
  exclusions: string[];
};

export type Baseline = Commitments & { saved: string };

export function snapshot({ items, exclusions }: Analysis): Commitments {
  const decisions: Baseline["decisions"] = {};
  const { labels } = info(items);
  for (const key of keys) {
    if (items[key].status === "Confirmed")
      decisions[key] = { label: labels[key], value: items[key].value };
  }
  return {
    decisions,
    exclusions: [...new Set(exclusions)],
  };
}

export type Change = {
  kind: "Added" | "Changed" | "Reopened" | "Excluded" | "Exclusion lifted";
  label: string;
  before?: string;
  after?: string;
};

// Compare commitments only. Pending suggestions, private notes, checklist
// progress and manual export wording never become part of the client update.
export function compareScope(saved: Commitments, current: Analysis): Change[] {
  const changes: Change[] = [];
  const next = snapshot(current);
  for (const key of keys) {
    const old = saved.decisions[key];
    const now = next.decisions[key];
    if (old?.value === now?.value) continue;
    if (old && now)
      changes.push({
        kind: "Changed",
        label: now.label,
        before: old.value,
        after: now.value,
      });
    else if (old)
      changes.push({ kind: "Reopened", label: old.label, before: old.value });
    else if (now)
      changes.push({ kind: "Added", label: now.label, after: now.value });
  }
  for (const after of next.exclusions)
    if (!saved.exclusions.includes(after))
      changes.push({ kind: "Excluded", label: "Excluded from scope", after });
  for (const before of saved.exclusions)
    if (!next.exclusions.includes(before))
      changes.push({
        kind: "Exclusion lifted",
        label: "Exclusion removed",
        before,
      });
  return changes;
}

export function scopeUpdate(title: string, changes: Change[]) {
  return [
    title + " — scope update",
    "",
    ...changes.map(({ kind, label, before, after }) => {
      switch (kind) {
        case "Added":
          return "• Added " + label.toLowerCase() + " — " + after;
        case "Changed":
          return (
            "• " + label + " changed from “" + before + "” to “" + after + "”."
          );
        case "Reopened":
          return (
            "• Please reconfirm " +
            label.toLowerCase() +
            ". Previously “" +
            before +
            "”."
          );
        case "Excluded":
          return "• Excluded from scope — " + after;
        case "Exclusion lifted":
          return (
            "• Removed exclusion “" +
            before +
            "”. Please confirm before adding this work."
          );
      }
    }),
    "",
    "Please confirm these changes so we can check the budget and launch date before proceeding.",
  ].join("\n");
}
