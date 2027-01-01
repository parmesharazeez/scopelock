import { useEffect, useRef, useState } from "react";
import { reconcileExclusions } from "../../lib/scope";
import {
  entry,
  projectSchema,
  emptyLibrary,
  versions,
  librarySchema,
  conflictCopy,
  mergeProjects,
  type Entry,
  type Library,
  type Project,
} from "../../lib/projects";
import { exchange, makeCode } from "../../lib/sync";

import { libraryKey, type Account } from "./account";
const previous = "scopelock:tab:v1";

const changed = (rows: Entry[], base: Library["synced"]) =>
  rows.length !== Object.keys(base).length ||
  rows.some((r) => r.version !== base[r.id]);
const sorted = (rows: Entry[]) =>
  [...rows].sort((a, b) => b.updated.localeCompare(a.updated));
function readLibrary(key: string) {
  const text = localStorage.getItem(key);
  return text ? librarySchema.parse(JSON.parse(text)) : emptyLibrary();
}
function safeCurrent(current: string) {
  try {
    return sessionStorage.getItem(current) ?? localStorage.getItem(current);
  } catch {
    return null;
  }
}

export function useProjects(
  initial: Project,
  p: Project,
  replace: (p: Project, background?: boolean) => void,
  flash: (message: string) => void,
  editing: boolean,
  account?: Account,
) {
  const key = libraryKey(account);
  const current = "scopelock:current:v2" + (account ? ":" + account.id : "");
  function read() {
    const data = readLibrary(key);
    if (account) data.code = account.key;
    return data;
  }
  const [library, showLibrary] = useState<Library>(emptyLibrary);
  const [active, setActive] = useState<Entry>();
  const [status, setStatus] = useState<
    | "loading"
    | "local"
    | "pending"
    | "syncing"
    | "synced"
    | "offline"
    | "failed"
  >("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef({
    initial,
    p,
    replace,
    flash,
    editing,
    active,
    library,
  });
  latest.current = { initial, p, replace, flash, editing, active, library };
  const saved = useRef(initial);
  const lock = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(false);

  function switchEntry(
    item?: Entry,
    mode: "open" | "background" | "saved" = "open",
  ) {
    latest.current.active = item;
    const project = item?.project ?? initial;
    saved.current = project;
    setActive(item);
    try {
      sessionStorage.setItem(current, item?.id ?? "");
      localStorage.setItem(current, item?.id ?? "");
    } catch {}
    if (mode !== "saved")
      latest.current.replace(project, mode === "background");
  }
  function store(data: Library) {
    data.records = sorted(data.records);
    localStorage.setItem(
      key,
      JSON.stringify(account ? { ...data, code: undefined } : data),
    );
    latest.current.library = data;
    showLibrary(data);
    setStatus(
      !data.code
        ? "local"
        : changed(data.records, data.synced)
          ? "pending"
          : "synced",
    );
    setError("");
  }
  function warn() {
    latest.current.flash(
      "Couldn’t save in this browser. Open Projects to download a backup.",
    );
    setStatus("failed");
    setError(
      "Browser storage is full or blocked. Download a backup before leaving.",
    );
  }
  function schedule() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void sync();
    }, 850);
  }
  function persist(project: Project, asNew = false) {
    try {
      const data = read();
      if (data.code !== latest.current.library.code) throw Error();
      const former = asNew ? undefined : latest.current.active;
      const existing = data.records.find((r) => r.id === former?.id);
      const conflict = former && existing?.version !== former.version;
      const next = conflict
        ? conflictCopy(project)
        : entry(project, former?.id);
      data.records = [next, ...data.records.filter((r) => r.id !== next.id)];
      store(data);
      switchEntry(next, "saved");
      saved.current = project;
      if (conflict)
        latest.current.flash(
          "Another tab edited this project. Your changes are in a separate copy.",
        );
      if (data.code) schedule();
      return true;
    } catch {
      warn();
      return false;
    }
  }
  function open(item: Entry) {
    try {
      const fresh = read().records.find((r) => r.id === item.id);
      if (!fresh) {
        latest.current.flash("This project has been removed.");
        return;
      }
      switchEntry(fresh);
    } catch {
      warn();
    }
  }
  function remove(id?: string) {
    if (!id) {
      switchEntry();
      return;
    }
    try {
      const data = read();
      const expected = latest.current.library.records.find((r) => r.id === id);
      if (
        !expected ||
        data.records.find((r) => r.id === id)?.version !== expected.version
      ) {
        latest.current.flash(
          "This project changed. Reopen it before deleting.",
        );
        return;
      }
      data.records = data.records.filter((r) => r.id !== id);
      store(data);
      if (latest.current.active?.id === id) switchEntry();
      if (data.code) void sync();
    } catch {
      warn();
    }
  }
  async function sync(
    mode: "refresh" | "create" | "join" = "refresh",
    provided?: string,
  ) {
    if (lock.current) {
      dirty.current = true;
      return false;
    }
    if (mode === "refresh" && !latest.current.library.code) return false;
    if (timer.current) clearTimeout(timer.current);
    lock.current = true;
    setBusy(true);
    setStatus("syncing");
    setError("");
    let linked = false;
    try {
      const data = read();
      const code =
        mode === "create"
          ? makeCode()
          : mode === "join"
            ? provided?.trim()
            : data.code;
      if (
        !code ||
        data.code !== latest.current.library.code ||
        (mode !== "refresh" && data.code)
      )
        throw Error("Storage changed. Refresh to try again.");
      for (let i = 0; i < 3; i++) {
        const remote =
          mode === "create"
            ? null
            : await exchange(code, undefined, account?.id);
        if (mode !== "create" && !remote) continue;
        const merged = mergeProjects(
          data.records,
          remote?.records ?? [],
          data.synced,
        );
        let confirmed = remote;
        if (!remote || changed(merged.records, versions(remote.records))) {
          confirmed = await exchange(
            code,
            {
              records: merged.records,
              revision: remote?.revision ?? null,
            },
            account?.id,
          );
        }
        if (!confirmed) continue;
        if (!alive.current) return false;
        const now = read();
        if (now.code !== data.code)
          throw Error("Connection changed on this device. Reopen Projects.");
        if (
          mode === "refresh" &&
          JSON.stringify(now.synced) !== JSON.stringify(data.synced)
        ) {
          dirty.current = true;
          return false;
        }
        // Rebase any edits made while the network request was in flight.
        const rebased = mergeProjects(
          now.records,
          confirmed.records,
          versions(data.records),
        );
        const next = {
          records: rebased.records,
          code,
          synced: versions(confirmed.records),
        };
        store(next);
        linked = true;
        const here = latest.current.active;
        const match = next.records.find((r) => r.id === here?.id);
        if (
          account &&
          !here &&
          !latest.current.editing &&
          latest.current.p === initial &&
          next.records.length > 0 &&
          !data.records.length
        )
          switchEntry(next.records[0], "background");
        if (here && match?.version !== here.version) {
          if (!latest.current.editing && latest.current.p === saved.current)
            switchEntry(match, "background");
          else
            latest.current.flash(
              "Project changed on another device. Reopen it in Projects for the latest version.",
            );
        }
        if (merged.conflicts || rebased.conflicts)
          latest.current.flash(
            "Both versions were kept. Check Projects for a conflict copy.",
          );
        if (changed(next.records, next.synced)) dirty.current = true;
        return true;
      }
      throw Error("Another device is saving. Please retry sync.");
    } catch (e) {
      if (alive.current) {
        setStatus(latest.current.library.code ? "offline" : "local");
        setError(e instanceof Error ? e.message : "Can’t sync right now.");
      }
      return false;
    } finally {
      lock.current = false;
      if (alive.current) {
        setBusy(false);
        if (dirty.current && (linked || latest.current.library.code)) {
          dirty.current = false;
          schedule();
        }
      }
    }
  }
  function disconnect() {
    if (account || lock.current) return;
    try {
      const data = read();
      if (
        data.code !== latest.current.library.code ||
        changed(data.records, data.synced)
      )
        throw Error();
      store(emptyLibrary());
      switchEntry();
    } catch {
      setError("Sync your latest changes before disconnecting.");
    }
  }
  function fresh() {
    latest.current.active = undefined;
    setActive(undefined);
  }
  useEffect(() => {
    alive.current = true;
    try {
      let data = read();
      showLibrary(data);
      latest.current.library = data;
      let legacy: string | null = null;
      try {
        legacy = sessionStorage.getItem(previous);
      } catch {}
      let old;
      try {
        old = legacy ? projectSchema.safeParse(JSON.parse(legacy)) : null;
      } catch {}
      const selection = safeCurrent(current);
      const chosen =
        selection === null ||
        (account && !data.records.some((r) => r.id === selection))
          ? sorted(data.records)[0]
          : data.records.find((r) => r.id === selection);
      if (
        old?.success &&
        JSON.stringify(old.data) !==
          JSON.stringify(projectSchema.parse(initial)) &&
        !data.code
      ) {
        const project = { ...old.data, ...reconcileExclusions(old.data) };
        const duplicate = data.records.find(
          (r) => JSON.stringify(r.project) === JSON.stringify(old.data),
        );
        const migrated = duplicate ?? entry(project);
        if (!duplicate) {
          data = { ...data, records: [migrated, ...data.records] };
          store(data);
        }
        switchEntry(migrated, "background");
      } else if (chosen) switchEntry(chosen, "background");
      if (legacy && old?.success && !data.code)
        sessionStorage.removeItem(previous);
      setStatus(data.code ? "pending" : "local");
      if (data.code) schedule();
    } catch {
      warn();
    }
    function update() {
      if (!alive.current) return;
      try {
        const next = read(),
          old = latest.current;
        if (next.code !== old.library.code) {
          if (!next.code) {
            switchEntry();
          } else if (!old.library.code) {
            old.flash("Sync was connected in another tab.");
          }
        }
        if (
          next.records.find((r) => r.id === old.active?.id)?.version !==
            old.active?.version &&
          !old.editing &&
          old.p === saved.current
        ) {
          switchEntry(
            next.records.find((r) => r.id === old.active?.id),
            "background",
          );
        }
        latest.current.library = next;
        showLibrary(next);
        setStatus(
          !next.code
            ? "local"
            : changed(next.records, next.synced)
              ? "pending"
              : "synced",
        );
      } catch {
        warn();
      }
    }
    const storageChange = (e: StorageEvent) => {
      if (e.key === key || e.key === null) update();
    };
    const reconnect = () => {
      if (latest.current.library.code && !lock.current) void sync();
    };
    function visibility() {
      if (
        document.visibilityState === "hidden" &&
        latest.current.library.code &&
        changed(latest.current.library.records, latest.current.library.synced)
      )
        reconnect();
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("storage", storageChange);
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("storage", storageChange);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", reconnect);
    };
  }, []);
  useEffect(() => {
    if (p === initial || p === saved.current) return;
    persist(p);
  }, [p]);
  return {
    account,
    active,
    library,
    status,
    error,
    busy,
    sync,
    disconnect,
    open,
    remove,
    fresh,
    importProject: (project: Project) => {
      if (persist(project, true)) {
        replace(project);
        return true;
      }
      return false;
    },
    saveSample: () => persist(p, true),
  };
}
