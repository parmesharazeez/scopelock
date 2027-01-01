import { z } from "zod";
import { keys, states, type Analysis, type Key } from "./scope";
import type { Baseline } from "./baseline";

export type Project = Analysis & {
  baseline?: Baseline;
  title: string;
  request: string;
  replies: string[];
  questions: Partial<Record<Key, string>>;
  body?: string;
  tasks?: string;
  includeChecklist?: boolean;
  checked: number[];
  demo: boolean;
  ai?: "checked" | "fallback";
};

const str = z.string();
const field = z.enum(keys);
const finding = z.object({
  status: z.enum(states),
  value: str,
  source: str,
  quote: str,
  reason: str,
  manual: z.boolean().optional(),
  conflict: str.optional(),
  options: z.array(z.object({ value: str, quote: str })).optional(),
});
export const projectSchema = z.object({
  title: str.trim().min(1).max(80),
  request: str.min(1).max(5000),
  replies: z.array(str),
  items: z.record(field, finding),
  exclusions: z.array(str),
  questions: z.partialRecord(field, str),
  body: str.optional(),
  tasks: str.optional(),
  includeChecklist: z.boolean().optional(),
  checked: z.array(z.int().nonnegative()),
  demo: z.boolean(),
  ai: z.enum(["checked", "fallback"]).optional(),
  baseline: z
    .object({
      saved: z.iso.datetime(),
      decisions: z.partialRecord(field, z.object({ label: str, value: str })),
      exclusions: z.array(str),
    })
    .optional(),
}) satisfies z.ZodType<Project>;

export const recordSchema = z.object({
  id: z.uuid(),
  version: z.uuid(),
  updated: z.iso.datetime(),
  project: projectSchema,
});
export type Entry = z.infer<typeof recordSchema>;
export const recordsSchema = z
  .array(recordSchema)
  .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length);
export const librarySchema = z.object({
  records: recordsSchema,
  synced: z.record(z.uuid(), z.uuid()),
  code: str.optional(),
});
export type Library = z.infer<typeof librarySchema>;
export const emptyLibrary = (): Library => ({ records: [], synced: {} });
export const versions = (rows: Entry[]) =>
  Object.fromEntries(rows.map((r) => [r.id, r.version]));
export function entry(
  project: Project,
  id = crypto.randomUUID() as string,
): Entry {
  return {
    project,
    id,
    version: crypto.randomUUID(),
    updated: new Date().toISOString(),
  };
}
export function conflictCopy(project: Project) {
  const suffix = " (conflict copy)";
  return entry({
    ...project,
    title: project.title.slice(0, 80 - suffix.length) + suffix,
  });
}

// A missing entry means deletion only if the device previously saw that version.
// Concurrent edits retain both versions. An unrelated edit never resurrects a deletion.
export function mergeProjects(
  local: Entry[],
  remote: Entry[],
  base: Record<string, string>,
) {
  const mine = new Map(local.map((r) => [r.id, r]));
  const theirs = new Map(remote.map((r) => [r.id, r]));
  const records: Entry[] = [];
  let conflicts = 0;
  for (const id of new Set([...mine.keys(), ...theirs.keys()])) {
    const a = mine.get(id),
      b = theirs.get(id);
    if (a?.version === b?.version || b?.version === base[id]) {
      if (a) records.push(a);
    } else if (a?.version === base[id]) {
      if (b) records.push(b);
    } else {
      if (b) records.push(b);
      if (a) records.push(conflictCopy(a.project));
      conflicts++;
    }
  }
  return { records, conflicts };
}

export function backup(project: Project) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ format: "scopelock-1", project })], {
      type: "application/json",
    }),
  );
  a.download =
    (project.title.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "ScopeLock") +
    ".scopelock.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function readBackup(text: string): Project {
  return z
    .object({ format: z.literal("scopelock-1"), project: projectSchema })
    .parse(JSON.parse(text)).project;
}
