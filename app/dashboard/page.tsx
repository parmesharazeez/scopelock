"use client";
import Link from "next/link";
import { previewReply } from "../../lib/reply";
import { compareScope, snapshot } from "../../lib/baseline";
import { BaselineCard, BaselineReview } from "./baseline";
import { ReplyImpact } from "./reply-impact";
import {
  ClientDocument,
  PreviewControls,
  clientText,
  type ClientBrief,
} from "./client-brief";
import { getImageProps } from "next/image";
import { examples } from "../../lib/examples";
import { useState, useRef, useEffect, ReactNode } from "react";
import {
  ArrowRight,
  Plus,
  ScanSearch,
  MessagesSquare,
  FileText,
  CircleHelp,
  CircleUserRound,
  FolderOpen,
  PenLine,
  MessageSquareText,
  ChevronRight,
  Globe,
  ShoppingBag,
  Wallet,
  CalendarDays,
  Palette,
  ShoppingCart,
  Boxes,
  Images,
  CheckCircle2,
  CircleDashed,
  CircleAlert,
  X,
  ChevronDown,
  Eye,
  EyeOff,
  ArrowDownWideNarrow,
  ClipboardPaste,
  Camera,
  CalendarCheck2,
  Sparkles,
  LoaderCircle,
  CakeSlice,
  ArrowDown,
  CircleCheck,
  ChevronLeft,
  Copy,
  Check,
  ArrowLeft,
  ShieldCheck,
  Download,
  Printer,
  Undo2,
  ClipboardList,
  ArrowUpRight,
  Trash2,
  MessageSquarePlus,
  SquarePen,
} from "lucide-react";
import {
  analyze,
  canSelectOption,
  reconcileExclusions,
  conflictingExclusion,
  sample,
  brief,
  info,
  keys,
  states,
  type Key,
  type Finding,
  type Analysis,
  type Status,
} from "../../lib/scope";

import type { Project } from "../../lib/projects";
import { useAccount, type Account } from "./account";
import { useProjects } from "./use-projects";
import { ProjectLibrary, saveLabel } from "./project-library";
type Tab = "Review" | "Questions" | "Brief";
type Modal =
  | "projects"
  | "ai"
  | "baseline"
  | "samples"
  | "help"
  | "new"
  | "edit"
  | "rename"
  | "reply"
  | "changes"
  | "decision"
  | "pair"
  | "exclude"
  | "clear"
  | null;
const icons = {
  project: Globe,
  feature: ShoppingBag,
  budget: Wallet,
  date: CalendarDays,
  style: Palette,
  flow: ShoppingCart,
  size: Boxes,
  content: Images,
};
const nav = [
  ["Review", ScanSearch],
  ["Questions", MessagesSquare],
  ["Brief", FileText],
] as const;
const make = (
  request: string,
  result = analyze(request),
  demo = false,
): Project => ({
  ...result,
  request,
  demo,
  title:
    result.items.project.status === "Confirmed"
      ? result.items.project.value.slice(0, 80)
      : "Untitled project",
  replies: [],
  questions: {},
  checked: [],
});
function artwork(file: string) {
  const src = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/" + file;
  if (process.env.NEXT_PUBLIC_STATIC) return "url(" + src + ")";
  const { props } = getImageProps({
    src,
    alt: "",
    width: 384,
    height: file === "paper.png" ? 384 : 216,
  });
  if (!props.srcSet) return "url(" + src + ")";
  return (
    "image-set(" +
    props.srcSet
      .split(", ")
      .map((candidate) => {
        const [url, scale] = candidate.split(" ");
        return 'url("' + url + '") ' + scale;
      })
      .join(", ") +
    ")"
  );
}
const sampleIcons = [ShoppingBag, CalendarCheck2, Camera, CakeSlice];
const initial = make(sample, undefined, true);

const reviewModeKey = "scopelock:request-gemini";
const stateIcon = {
  Confirmed: CheckCircle2,
  Unclear: CircleAlert,
  Missing: CircleDashed,
};
function Badge({ status }: { status: Status }) {
  const Icon = stateIcon[status];
  return (
    <span className={"badge " + status}>
      <Icon size={15} />
      {status}
    </span>
  );
}
function ModalBox({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = el.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="dialogTitle"
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row">
          <h2 id="dialogTitle">{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Evidence({
  text,
  items,
  select,
  active,
}: {
  text: string;
  items: Project["items"];
  select: (k: Key) => void;
  active?: Key;
}) {
  const chunks: ReactNode[] = [];
  let at = 0;
  const ranges = keys
    .flatMap((k) => {
      const f = items[k];
      if (!f.quote || f.status === "Missing") return [];
      const source = f.source
        .split("\n")
        .find((s) => s.includes(f.quote) && text.includes(s));
      if (!source) return [];
      const start = text.indexOf(source) + source.indexOf(f.quote);
      return [{ k, start, to: start + f.quote.length }];
    })
    .sort((a, b) => a.start - b.start || a.to - b.to);
  for (const { k, start, to } of ranges) {
    if (start < at) continue;
    chunks.push(
      text.slice(at, start),
      <span
        key={k}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select(k);
          }
        }}
        onClick={() => select(k)}
        className={"mark " + items[k].status + (k === active ? " active" : "")}
      >
        {text.slice(start, to)}
      </span>,
    );
    at = to;
  }
  return (
    <div className="evidence">
      {chunks}
      {text.slice(at)}
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
  limit = 5000,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  rows?: number;
  placeholder?: string;
  limit?: number;
}) {
  return (
    <label className="field">
      {label}
      <textarea
        rows={rows}
        placeholder={placeholder}
        maxLength={limit}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export default function Page() {
  const { state, activate } = useAccount();
  if (!state)
    return (
      <main className="accountLoading" role="status">
        Opening ScopeLock…
      </main>
    );
  return (
    <Workspace
      key={state.account?.id ?? "guest"}
      account={state.account}
      enabled={state.enabled}
      unavailable={state.unavailable}
      activate={activate}
    />
  );
}
function Workspace({
  account,
  enabled,
  unavailable,
  activate,
}: {
  account?: Account;
  enabled: boolean;
  unavailable?: boolean;
  activate: (account?: Account) => void;
}) {
  const [accountView, accountTab] = useState(false);
  const [p, set] = useState<Project>(initial);
  const [undo, remember] = useState<{ before: Project; after: Project } | null>(
    null,
  );
  const [preview, setPreview] = useState(false);
  const [tab, go] = useState<Tab>("Review");
  const [openFirst, sortOpen] = useState(false);
  const [showMarks, mark] = useState(true);
  const [editingBody, editBody] = useState(false);
  const [editingTasks, editTasks] = useState(false);
  const [pasteError, pasteFailed] = useState(false);
  const [modal, show] = useState<Modal>(null);
  const [filter, filterBy] = useState<Status | "All">("All");
  const [active, hover] = useState<Key>();
  const [key, choose] = useState<Key>("project");
  const [draft, edit] = useState<Finding>(initial.items.project);
  const [text, type] = useState("");
  const [pending, propose] = useState<Analysis>(initial);
  const [approved, approve] = useState<string[]>([]);
  const [notice, notify] = useState("");

  const [available, enable] = useState<boolean | null>(
    process.env.NEXT_PUBLIC_STATIC ? false : null,
  );
  const [geminiEnabled, setGeminiEnabled] = useState(true);
  const useAI = available === true && geminiEnabled;
  function selectReviewMode(enabled: boolean) {
    setGeminiEnabled(enabled);
    try {
      sessionStorage.setItem(reviewModeKey, String(enabled));
    } catch {
      // The current page still remembers the choice without storage.
    }
  }
  const [replyEngine, replyReviewed] = useState("");
  const [busy, wait] = useState(false);
  const [manual, manualReply] = useState<Key>("flow");
  const [value, write] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const projects = useProjects(
    initial,
    p,
    replace,
    flash,
    (!!modal && modal !== "projects") ||
      editingBody ||
      editingTasks ||
      tab === "Questions",
    account,
  );
  useEffect(() => {
    try {
      setGeminiEnabled(sessionStorage.getItem(reviewModeKey) !== "false");
    } catch {}
    const here = new URL(window.location.href);
    if (here.searchParams.get("new") === "1") {
      show("new");
      here.searchParams.delete("new");
      window.history.replaceState(window.history.state, "", here.toString());
    }

    if (process.env.NEXT_PUBLIC_STATIC) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 4000);
    fetch("/api/analyze", { signal: controller.signal, cache: "no-store" })
      .then(
        async (response) =>
          response.ok && (await response.json()).available === true,
      )
      .then((value) => {
        if (active) enable(value);
      })
      .catch(() => {
        if (active) enable(false);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);
  function flash(msg: string) {
    notify(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3400);
  }
  function navigate(t: Tab) {
    go(t);
    setPreview(false);
    editTasks(false);
    editBody(false);
    filterBy("All");
    hover(undefined);
    window.scrollTo(0, 0);
  }
  const { items } = p;
  const sampleIndex = examples.findIndex(
    (example) => example.text === p.request,
  );
  const sampleForProject = examples[sampleIndex];
  const sortedKeys = openFirst
    ? [...keys].sort(
        (a, b) =>
          Number(items[a].status === "Confirmed") -
          Number(items[b].status === "Confirmed"),
      )
    : keys;
  const visible = sortedKeys.filter(
    (k) => filter === "All" || items[k].status === filter,
  );
  const position = visible.indexOf(key);
  async function pasteRequest() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim() || pasted.length > 5000) throw new Error();
      type(pasted);
      pasteFailed(false);
    } catch {
      pasteFailed(true);
    }
  }
  const { labels, questions, pair, store, booking } = info(items);
  const { open, body, tasks } = brief(p);
  const score = 8 - open.length;
  const scopeChanges = p.baseline ? compareScope(p.baseline, p) : [];
  const q = (k: Key) => p.questions[k] ?? questions[k];
  const questionText = open
    .map(q)
    .filter((a) => a.trim())
    .map((s, i) => i + 1 + ". " + s)
    .join("\n");
  const briefBody = p.body ?? body;
  const taskText = p.tasks ?? tasks.join("\n");
  const list = taskText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const checks = list
    .map((s, i) => (p.checked.includes(i) ? "[x] " : "[ ] ") + s)
    .join("\n");
  const undecided = open.map((k) => labels[k]).join(", ") || "None";
  const includeChecklist = p.includeChecklist ?? true;
  const doc: ClientBrief = {
    title: p.title,
    edited: p.body,
    confirmed: keys
      .filter((k) => items[k].status === "Confirmed")
      .map((k) => ({ label: labels[k], value: items[k].value })),
    excluded: p.exclusions,
    questions: open.map((k) => ({ label: labels[k], value: q(k).trim() })),
    tasks: includeChecklist
      ? list.map((text, i) => ({ text, done: p.checked.includes(i) }))
      : [],
  };
  function changePreview(showPreview: boolean) {
    setPreview(showPreview);
    window.scrollTo(0, 0);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>(
          showPreview ? ".clientView button" : ".previewButton",
        )
        ?.focus({ preventScroll: true }),
    );
  }
  const dirty =
    p.body !== undefined || p.tasks !== undefined || !!p.checked.length;
  const reset = { body: undefined, tasks: undefined, checked: [] };
  const warning = dirty ? (
    <p className="warning">
      Applying changes will regenerate the brief and checklist, replacing your
      edits and checkmarks.
    </p>
  ) : null;
  function start(m: Modal, s = "") {
    type(s);
    pasteFailed(false);
    show(m);
    write("");
    manualReply(open[0] ?? "flow");
  }
  function decision(k: Key) {
    choose(k);
    edit({ ...items[k] });
    show("decision");
  }
  function close() {
    if (!busy) show(null);
  }
  function replace(project: Project, background = false) {
    remember(null);
    set(project);
    mark(true);
    sortOpen(false);
    if (!background) {
      navigate("Review");
      show(null);
    }
  }
  async function review() {
    if (busy || available === null || !text.trim()) return;
    wait(true);
    let result = analyze(text.trim());
    let engine: Project["ai"];
    let fallbackReason = "Gemini unavailable";
    if (available && (useAI || modal === "ai"))
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.trim(), consent: true }),
          signal: AbortSignal.timeout(22000),
        });
        if (!res.ok) {
          const issue = await res.json().catch(() => null);
          if (res.status === 429) fallbackReason = "Gemini limit reached";
          else if (issue?.error === "timeout")
            fallbackReason = "Gemini timed out";
          else if (issue?.error === "invalid_response")
            fallbackReason = "Couldn’t verify Gemini’s answer";
          throw Error();
        }
        const response: Analysis = await res.json();
        if (
          !Array.isArray(response?.exclusions) ||
          !keys.every(
            (k) =>
              states.includes(response.items?.[k]?.status) &&
              typeof response.items[k].reason === "string",
          )
        )
          throw Error();
        result = response;
        engine = "checked";
      } catch {
        engine = "fallback";
        flash(fallbackReason + ". Showing the local review.");
      }
    wait(false);
    if (modal === "ai") {
      const next = { ...items };
      const added = keys.filter(
        (k) =>
          items[k].status === "Missing" &&
          result.items[k].reason.startsWith("Gemini"),
      );
      for (const k of added) next[k] = result.items[k];
      set({ ...p, items: next, ai: engine });
      if (engine === "checked") {
        filterBy("All");
        flash(
          added.length
            ? "Gemini suggested " +
                added
                  .map((k) => info(next).labels[k].toLowerCase())
                  .join(", ") +
                ". Check the highlighted wording."
            : "Gemini found no additional decisions.",
        );
      }
      show(null);
      return;
    }
    if (modal !== "reply") {
      if (modal === "new") projects.fresh();
      replace({
        ...make(
          text.trim(),
          result,
          examples.some((ex) => ex.text === text.trim()),
        ),
        ai: engine,
        baseline: modal === "edit" ? p.baseline : undefined,
      });
      return;
    }
    for (const k of keys) {
      const old = items[k],
        next = result.items[k];
      if (next.status === "Missing") continue;
      if (
        old.status === "Confirmed" &&
        old.value.toLowerCase() !== next.value.toLowerCase()
      ) {
        next.status = "Unclear";
        next.reason =
          "Different from the confirmed value. Resolve this change in Review.";
      }
    }
    result.exclusions = result.exclusions.filter(
      (s) => !p.exclusions.includes(s),
    );
    replyReviewed(
      engine === "checked"
        ? "Checked with Gemini"
        : engine === "fallback"
          ? fallbackReason + " · Local review"
          : "Local review",
    );
    // A new review can change the suggestions even for the same reply.
    approve([]);
    propose(result);
    show("changes");
  }
  const impact =
    modal === "changes" && approved.length
      ? previewReply(p, pending, approved, list)
      : null;
  function apply() {
    const project: Project = {
      ...p,
      ...(impact && {
        ...reset,
        ...impact.scope,
        questions: Object.fromEntries(
          Object.entries(p.questions).filter(([k]) => !approved.includes(k)),
        ),
      }),
      replies: [...p.replies, text.trim()],
    };
    replace(project);
    remember({ before: p, after: project });
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      flash("Copied to clipboard");
    } catch {
      const a = document.createElement("textarea");
      a.value = s;
      document.body.appendChild(a);
      a.select();
      const ok = document.execCommand("copy");
      a.remove();
      flash(
        ok
          ? "Copied to clipboard"
          : "Clipboard unavailable. Select and copy the text manually.",
      );
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([clientText(doc)], {
        type: "text/plain;charset=utf-8",
      }),
    );
    a.download =
      (p.title.replace(/[^\w -]/g, "") || "ScopeLock") + " - brief.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const conflicts = keys.filter((k) => items[k].conflict);
  const blocked =
    modal === "decision" &&
    draft.status === "Confirmed" &&
    ["project", "feature", "flow"].includes(key)
      ? conflictingExclusion(draft.value, p.exclusions)
      : undefined;
  const compare = pair && items.flow.status !== "Confirmed";
  const suggestions = keys.filter((k) => pending.items[k].status !== "Missing");
  const missing = {
    project: "Project type not specified",
    feature: "Main feature not specified",
    date: "No target date provided",
    style: "No visual reference provided",
    flow: store
      ? "How customers will place orders"
      : booking
        ? "How visitors will book"
        : "Steps a visitor should take",
    size: store ? "Number of products at launch" : "Number of pages or items",
    content: "Who provides copy and images",
    budget: "No budget provided",
  };
  const description = (k: Key) => {
    const f = items[k];
    return f.status === "Missing"
      ? missing[k]
      : f.value +
          (f.status === "Unclear" &&
          !f.manual &&
          !f.reason.startsWith("Multiple")
            ? k === "date" && f.reason.includes("specific")
              ? " · No specific date"
              : k === "style" && f.reason.includes("visual")
                ? " · No reference provided"
                : ""
            : "");
  };
  const toggle = (id: string) =>
    approve(
      approved.includes(id)
        ? approved.filter((x) => x !== id)
        : [...approved, id],
    );
  const compareButton = (
    <button className="compare" onClick={() => show("pair")}>
      <span className="compareCopy">
        <strong>
          Two-build test <ArrowUpRight />
        </strong>
        <small>
          {store
            ? "WhatsApp or website checkout?"
            : "Booking request or instant reservation?"}
        </small>
        <span className="compareAction">
          Compare options <ArrowRight />
        </span>
      </span>
      <span
        aria-hidden="true"
        className={"art " + (store ? "cartArt" : "glassArt")}
        style={{ backgroundImage: artwork(store ? "cart.png" : "paper.png") }}
      />
    </button>
  );
  const sampleChoices = (
    <div className="sampleChoices">
      {examples.map((example, i) => {
        const Icon = sampleIcons[i];
        return (
          <button
            key={example.name}
            aria-pressed={
              modal === "samples" ? i === sampleIndex : text === example.text
            }
            onClick={() => {
              if (modal === "samples") start("new", example.text);
              else type(example.text);
            }}
          >
            <Icon />
            <span>
              <strong>{example.name}</strong>
              <small>{example.focus}</small>
            </span>
            {modal === "samples" && <ChevronRight />}
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      <header>
        <div className="shell header">
          <Link
            prefetch={false}
            className="logo"
            href="/"
            aria-label="ScopeLock home"
          >
            <img
              src={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/icon.svg"}
              alt=""
              width="36"
              height="36"
            />
            ScopeLock
          </Link>
          <nav aria-label="Project">
            {nav.map(([name, Icon]) => (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                onClick={() => navigate(name)}
              >
                <Icon />
                {name}
                {name === "Questions" && open.length > 0 && (
                  <span aria-hidden="true" className="navCount">
                    {open.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="actions">
            <button
              className="openProjects"
              title="Projects"
              aria-label="Projects"
              onClick={() => {
                accountTab(false);
                show("projects");
              }}
            >
              <FolderOpen size={21} />
              <span>Projects</span>
              {(projects.status === "failed" ||
                projects.status === "offline") && <i />}
            </button>
            <button
              className="icon"
              title="How it works"
              aria-label="How it works"
              onClick={() => show("help")}
            >
              <CircleHelp size={21} />
            </button>
            {enabled && (
              <button
                className="accountTrigger"
                aria-label={account ? "My account" : "Sign in"}
                title={account?.email || "Sign in"}
                onClick={() => {
                  accountTab(true);
                  show("projects");
                }}
              >
                {account ? (
                  <b>{account.email[0].toUpperCase()}</b>
                ) : (
                  <>
                    <CircleUserRound size={21} />
                    <span>Sign in</span>
                  </>
                )}
              </button>
            )}
            <span className="divider" />
            <button className="dark" onClick={() => start("new")}>
              <Plus />
              New request
            </button>
          </div>
        </div>
      </header>
      <main className={preview ? "previewing" : undefined}>
        {projects.status === "failed" && (
          <div role="alert" className="shell saveProblem">
            {projects.error}{" "}
            <button
              className="link"
              onClick={() => {
                accountTab(false);
                show("projects");
              }}
            >
              Open Projects
            </button>
          </div>
        )}
        <div className="projectBanner">
          <div className="shell projectGrid">
            <div className="projectName">
              {p.demo ? (
                <button
                  className="projectLabel eyebrow"
                  aria-label="Switch sample project"
                  onClick={() => show("samples")}
                >
                  Sample project
                  <ChevronDown />
                </button>
              ) : (
                <div className="projectLabel eyebrow">Client project</div>
              )}
              <div className="title">
                <h1>{p.title}</h1>
                <button
                  className="icon"
                  title="Rename project"
                  aria-label="Rename project"
                  onClick={() => start("rename", p.title)}
                >
                  <PenLine />
                </button>
              </div>
            </div>
            <div className="pageActions">
              {tab === "Brief" ? (
                <>
                  <button
                    className="dark previewButton"
                    onClick={() => changePreview(true)}
                  >
                    <Eye /> Client preview
                  </button>
                  <button className="ghost" onClick={() => window.print()}>
                    <Printer /> Print / PDF
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="dark"
                    onClick={() =>
                      navigate(
                        tab === "Review" && open.length ? "Questions" : "Brief",
                      )
                    }
                  >
                    {tab === "Review" && open.length
                      ? "Client questions"
                      : "View brief"}
                    <ArrowRight />
                  </button>
                  <button className="ghost" onClick={() => start("reply")}>
                    <MessageSquarePlus /> Add client reply
                  </button>
                </>
              )}
            </div>
            <span
              className={
                "scoreArt " + (tab === "Questions" ? "paperArt" : "lockArt")
              }
              aria-hidden="true"
              style={{
                backgroundImage: artwork(
                  tab === "Questions" ? "paper.png" : "lock.png",
                ),
              }}
            />
            <div
              className="progress"
              role="group"
              aria-label={score + " of 8 decisions confirmed"}
            >
              <div className="eyebrow">Scope clarity</div>
              {tab === "Review" && (
                <button
                  className="jump"
                  aria-label="Review decisions"
                  title="Review decisions"
                  onClick={() => {
                    const panel = document.getElementById("review");
                    panel?.focus({ preventScroll: true });
                    panel?.scrollIntoView({ block: "start" });
                  }}
                >
                  <ArrowDown />
                </button>
              )}
              <div className="score" key={score}>
                {score}
                <span>/ 8</span>
              </div>
              <div className="progressText">decisions confirmed</div>
              <div className="bars" aria-hidden="true">
                {keys.map((k, i) => (
                  <i key={k} className={i < score ? "solid" : ""} />
                ))}
              </div>
            </div>
          </div>
        </div>
        {undo?.after === p && !preview && (
          <div className="shell undoReply">
            <span role="status">
              <CircleCheck />{" "}
              {undo.before.items === p.items
                ? "Reply saved as a note"
                : "Reply applied"}
            </span>
            <button
              className="plain"
              onClick={() => {
                replace(undo.before);
                flash("Reply undone");
              }}
            >
              <Undo2 /> Undo reply
            </button>
          </div>
        )}
        <div className={"shell workspace columns " + tab}>
          <aside>
            {tab !== "Brief" ? (
              <>
                <section className="card request">
                  <div className="row">
                    <h2>
                      <MessageSquareText />
                      Client request
                    </h2>
                    <button
                      className="plain"
                      onClick={() => start("edit", p.request)}
                    >
                      <SquarePen />
                      Edit
                    </button>
                  </div>
                  <div className={showMarks ? "marked" : "unmarked"}>
                    <Evidence
                      items={items}
                      text={p.request}
                      select={decision}
                      active={active}
                    />
                    {p.replies.map((s, i) => (
                      <div key={i} className="reply">
                        <div className="eyebrow">Reply {i + 1}</div>
                        <Evidence
                          items={items}
                          text={s}
                          active={active}
                          select={decision}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="legend">
                    <span>Confirmed</span>
                    <span>Unclear</span>
                    <button
                      className="plain"
                      aria-pressed={showMarks}
                      onClick={() => mark(!showMarks)}
                    >
                      {showMarks ? <EyeOff /> : <Eye />}
                      {showMarks ? "Hide" : "Show"} highlights
                    </button>
                  </div>
                </section>
                {compare && compareButton}
              </>
            ) : (
              <section className="card pad">
                <h2>
                  <CircleDashed />
                  To be confirmed
                </h2>
                <div className="unresolved">
                  {open.map((k) => (
                    <button key={k} onClick={() => decision(k)}>
                      {labels[k]}
                      <ChevronRight />
                    </button>
                  ))}
                  {!open.length && <p>All eight decisions confirmed.</p>}
                </div>
                {open.length > 0 && (
                  <button
                    className="outline full"
                    onClick={() => navigate("Questions")}
                  >
                    <ArrowLeft />
                    Client questions
                  </button>
                )}
              </section>
            )}
            {(p.baseline || score > 0 || p.exclusions.length > 0) && (
              <BaselineCard
                saved={p.baseline}
                count={scopeChanges.length}
                open={() => show("baseline")}
              />
            )}
          </aside>
          <div className="mainCol">
            {tab === "Review" && (
              <>
                <section id="review" tabIndex={-1} className="card review">
                  <div className="reviewHead">
                    <div className="row">
                      <h2>
                        <ScanSearch />
                        Scope review
                      </h2>
                      {p.ai === "checked" ? (
                        <span className="geminiBtn checked" role="status">
                          <Sparkles /> Gemini checked
                        </span>
                      ) : (
                        available && (
                          <button
                            className="geminiBtn"
                            onClick={() => start("ai", p.request)}
                          >
                            <Sparkles />
                            {p.ai === "fallback"
                              ? "Retry Gemini"
                              : "Check with Gemini"}
                          </button>
                        )
                      )}
                    </div>
                    {!!conflicts.length && (
                      <div className="conflictNote">
                        <CircleAlert />
                        <div>
                          <strong>Conflicting instructions</strong>
                          <div>
                            These decisions conflict with an exclusion. Review
                            them before adding the work to the brief.
                          </div>
                          <div className="conflictLinks">
                            {conflicts.map((k) => (
                              <button
                                className="link"
                                key={k}
                                onClick={() => decision(k)}
                              >
                                {labels[k]} <ChevronRight />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="filters" aria-label="Filter decisions">
                      {(["All", ...states] as const).map((s) => (
                        <button
                          key={s}
                          className={s}
                          aria-pressed={filter === s}
                          onClick={() => filterBy(s)}
                        >
                          {s !== "All" && <i />}
                          {s}{" "}
                          <span>
                            {s === "All"
                              ? 8
                              : keys.filter((k) => items[k].status === s)
                                  .length}
                          </span>
                        </button>
                      ))}
                      <button
                        className="plain sort"
                        aria-label="Open first"
                        title="Show open decisions first"
                        aria-pressed={openFirst}
                        onClick={() => {
                          filterBy("All");
                          sortOpen(!openFirst);
                        }}
                      >
                        <ArrowDownWideNarrow />
                        <span>Open first</span>
                      </button>
                    </div>
                  </div>
                  <div className="decisions">
                    {visible.map((k) => {
                      const f = items[k],
                        Icon = icons[k];
                      return (
                        <button
                          key={k}
                          className={
                            "decision " + (active === k ? "traced" : "")
                          }
                          onFocus={() => hover(k)}
                          onBlur={() => hover(undefined)}
                          onMouseEnter={() => hover(k)}
                          onMouseLeave={() => hover(undefined)}
                          onClick={() => decision(k)}
                        >
                          <span className="tile">
                            <Icon />
                          </span>
                          <span className="details">
                            <strong>
                              {labels[k]}{" "}
                              {f.reason.startsWith("Gemini") && (
                                <Sparkles
                                  className="aiHint"
                                  aria-label="Gemini suggestion"
                                />
                              )}
                            </strong>
                            <small>{description(k)}</small>
                          </span>
                          <Badge status={f.status} />
                          <ChevronRight className="chevron" />
                        </button>
                      );
                    })}
                    {filter !== "All" &&
                      !keys.some((k) => items[k].status === filter) && (
                        <p className="empty">
                          No {filter.toLowerCase()} decisions.{" "}
                          <button
                            className="link"
                            onClick={() => filterBy("All")}
                          >
                            Show all
                          </button>
                        </p>
                      )}
                  </div>
                </section>
                {p.exclusions.length > 0 && (
                  <section className="card pad">
                    <div className="row">
                      <h2>Excluded by client</h2>
                      <button
                        className="plain"
                        onClick={() =>
                          start("exclude", p.exclusions.join("\n"))
                        }
                      >
                        <PenLine />
                        Edit
                      </button>
                    </div>
                    {p.exclusions.map((s, i) => (
                      <p key={i}>{s}</p>
                    ))}
                  </section>
                )}
              </>
            )}
            {tab === "Questions" && (
              <section className="card pad qPanel">
                <div className="row">
                  <h2>
                    <MessagesSquare />
                    Client questions
                  </h2>
                  <button
                    className="outline"
                    disabled={!questionText}
                    onClick={() => copy(questionText)}
                  >
                    <Copy />
                    Copy all
                  </button>
                </div>
                <p>
                  {open.length
                    ? "Questions are ordered by impact on the project. Edit them before copying."
                    : "All decisions confirmed. Your brief is ready to review."}
                </p>
                {open.map((k, i) => (
                  <div className="question" key={k}>
                    <div className="row">
                      <strong>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        {labels[k]}
                        {i === 0 && <em className="priority">Ask first</em>}
                      </strong>
                      <button
                        className="icon"
                        aria-label={"Copy " + labels[k] + " question"}
                        disabled={!q(k).trim()}
                        onClick={() => copy(q(k))}
                      >
                        <Copy />
                      </button>
                    </div>
                    <textarea
                      aria-label={labels[k] + " question"}
                      rows={2}
                      value={q(k)}
                      onChange={(e) =>
                        set({
                          ...p,
                          questions: { ...p.questions, [k]: e.target.value },
                        })
                      }
                    />
                  </div>
                ))}
                <div className="row bottom">
                  <button
                    className="plain"
                    onClick={() => set({ ...p, questions: {} })}
                  >
                    <Undo2 />
                    Reset questions
                  </button>
                  <button className="dark" onClick={() => start("reply")}>
                    <Plus />
                    Add client reply
                  </button>
                </div>
              </section>
            )}
            {tab === "Brief" && (
              <>
                <section className="card pad">
                  <div className="row">
                    <h2>
                      <FileText />
                      Project brief
                    </h2>
                    <div className="tools">
                      <button
                        className="icon"
                        aria-label={
                          editingBody ? "Finish editing brief" : "Edit brief"
                        }
                        title={editingBody ? "Done" : "Edit brief"}
                        onClick={() => editBody(!editingBody)}
                      >
                        {editingBody ? <Check /> : <PenLine />}
                      </button>
                      <button
                        className="outline"
                        onClick={() => copy(clientText({ ...doc, tasks: [] }))}
                      >
                        <Copy />
                        Copy brief
                      </button>
                    </div>
                  </div>
                  {editingBody ? (
                    <>
                      <textarea
                        className="brief"
                        aria-label="Project brief"
                        value={briefBody}
                        rows={Math.max(6, briefBody.split("\n").length + 2)}
                        onChange={(e) => set({ ...p, body: e.target.value })}
                      />
                      <button className="dark" onClick={() => editBody(false)}>
                        Done editing
                      </button>
                    </>
                  ) : p.body !== undefined ? (
                    <div className="freeText">
                      {p.body || "Your brief is empty. Edit it to add details."}
                    </div>
                  ) : (
                    <>
                      <dl className="summary">
                        {keys
                          .filter((k) => items[k].status === "Confirmed")
                          .map((k) => (
                            <div key={k}>
                              <dt>{labels[k]}</dt>
                              <dd>{items[k].value}</dd>
                            </div>
                          ))}
                      </dl>
                      {!score && (
                        <p>
                          No confirmed decisions yet. Check the client request
                          in Review.
                        </p>
                      )}
                      {p.exclusions.length > 0 && (
                        <div className="exclusions">
                          <b>Excluded by client</b>
                          {p.exclusions.map((s, i) => (
                            <div key={i}>{s}</div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  <div className="remaining">
                    {open.length ? (
                      <>
                        <CircleDashed />
                        <span>
                          <b>Still open</b> {undecided}
                        </span>
                      </>
                    ) : (
                      <>
                        <CircleCheck /> All decisions confirmed
                      </>
                    )}
                  </div>
                </section>
                <section className="card pad deliverables">
                  <div className="row">
                    <h2>
                      <ClipboardList />
                      Deliverables
                    </h2>
                    <div className="tools">
                      <button
                        className="icon"
                        aria-label={
                          editingTasks
                            ? "Finish editing checklist"
                            : "Edit checklist"
                        }
                        title={editingTasks ? "Done" : "Edit checklist"}
                        onClick={() => editTasks(!editingTasks)}
                      >
                        {editingTasks ? <Check /> : <PenLine />}
                      </button>
                      <button
                        className="outline"
                        disabled={!checks}
                        onClick={() => copy(checks)}
                      >
                        <Copy />
                        Copy checklist
                      </button>
                    </div>
                  </div>
                  {editingTasks ? (
                    <>
                      <p>
                        Enter one task per line. Editing resets the checkmarks.
                      </p>
                      <textarea
                        aria-label="Deliverables checklist"
                        rows={Math.max(4, list.length + 2)}
                        value={taskText}
                        onChange={(e) =>
                          set({ ...p, tasks: e.target.value, checked: [] })
                        }
                      />
                      <button className="dark" onClick={() => editTasks(false)}>
                        Done editing
                      </button>
                    </>
                  ) : (
                    <>
                      {list.length ? (
                        <div className="completion">
                          <progress
                            value={p.checked.length}
                            max={list.length}
                          />
                          {p.checked.length} of {list.length} done
                        </div>
                      ) : (
                        <p>
                          Confirm a deliverable in Review or add a task with the
                          edit button.
                        </p>
                      )}
                      {list.map((s, i) => (
                        <label key={i} className="check">
                          <input
                            type="checkbox"
                            checked={p.checked.includes(i)}
                            onChange={() =>
                              set({
                                ...p,
                                checked: p.checked.includes(i)
                                  ? p.checked.filter((n) => n !== i)
                                  : [...p.checked, i],
                              })
                            }
                          />
                          <span>{s}</span>
                        </label>
                      ))}
                    </>
                  )}
                  <div className="row bottom">
                    <button
                      className="plain"
                      disabled={!dirty}
                      onClick={() => set({ ...p, ...reset })}
                    >
                      <Undo2 />
                      Reset edits
                    </button>
                    <button
                      className="outline"
                      title="Download as text"
                      onClick={download}
                    >
                      <Download /> Download brief
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
        <div className="shell clientView">
          {preview && (
            <PreviewControls
              back={() => changePreview(false)}
              copy={() => copy(clientText(doc))}
              download={download}
              checklist={includeChecklist}
              hasTasks={!!list.length}
              toggle={(includeChecklist) => set({ ...p, includeChecklist })}
            />
          )}
          <ClientDocument doc={doc} />
        </div>
        <footer className="shell">
          <span>
            <ShieldCheck />
            {saveLabel(projects)}
          </span>
          <button className="plain" onClick={() => show("clear")}>
            <Trash2 />
            Clear project
          </button>
        </footer>
      </main>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {modal === "projects" && (
        <ModalBox title="Projects" close={close}>
          <ProjectLibrary
            projects={projects}
            project={p}
            accountView={accountView}
            enabled={enabled}
            activate={activate}
            unavailable={unavailable}
          />
        </ModalBox>
      )}
      {modal === "baseline" && (
        <ModalBox
          title={
            p.baseline
              ? scopeChanges.length
                ? "Scope changes"
                : "Saved baseline"
              : "Save a scope baseline"
          }
          close={close}
        >
          <BaselineReview
            title={p.title}
            saved={p.baseline}
            current={snapshot(p)}
            changes={scopeChanges}
            save={() => {
              set({
                ...p,
                baseline: { ...snapshot(p), saved: new Date().toISOString() },
              });
              close();
              flash("Baseline saved");
            }}
          />
        </ModalBox>
      )}
      {modal === "ai" && (
        <ModalBox title="Check with Gemini" close={close}>
          <p>
            Gemini looks for details the local review missed. New suggestions
            stay unclear until you confirm them.
          </p>
          <h3>Text sent to Google</h3>
          <blockquote className="aiPreview">{p.request}</blockquote>
          <p className="privacy">
            <ShieldCheck />
            Only this request is sent. Remove private details before continuing.
          </p>
          <div className="row bottom">
            <button
              className="plain"
              disabled={busy}
              onClick={() => start("edit", p.request)}
            >
              <PenLine />
              Edit first
            </button>
            <button className="dark" disabled={busy} onClick={review}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Checking…
                </>
              ) : (
                <>
                  <Sparkles />
                  Send to Gemini
                </>
              )}
            </button>
          </div>
        </ModalBox>
      )}
      {modal === "samples" && (
        <ModalBox title="Try a sample project" close={close}>
          <p>
            Choose a request to preview. Your current project stays open until
            you review the new one.
          </p>
          {sampleChoices}
          <button className="dark full" onClick={() => start("new")}>
            <Plus />
            Use my own request
          </button>
        </ModalBox>
      )}
      {modal === "help" && (
        <ModalBox title="How ScopeLock works" close={close}>
          <p>Turn one client message into a project brief before you quote.</p>
          <h3>1. Review the evidence</h3>
          <p>
            Try the sample or start a new request. Select a highlight or
            decision to see its source and correct the result. Local rules can
            miss details, so check every finding.
          </p>
          {available && (
            <p>
              Try the Bakery sample and select <b>Review request</b>. Gemini
              checks requests and client replies by default. Turn it off before
              reviewing to skip Google’s check.
            </p>
          )}
          <h3>2. Resolve open decisions</h3>
          <p>
            Compare possible builds, copy your questions into chat, then add the
            client’s reply. Select only the changes you approve. Use{" "}
            <b>Save baseline</b> before a reply to compare later decisions with
            the original scope.
          </p>
          <h3>3. Share your brief</h3>
          <p>
            Edit the brief and checklist, copy them or download a text file.
            Save a PDF using Print. Projects save automatically in this browser.
            Open <b>Projects</b> to switch projects, back up a copy
            {!process.env.NEXT_PUBLIC_STATIC && " or sync devices"}.
          </p>
          <button className="dark full" onClick={close}>
            Got it
          </button>
        </ModalBox>
      )}
      {modal === "clear" && (
        <ModalBox title="Clear this project?" close={close}>
          <p>
            This deletes this project’s request, replies, baseline and edits
            {projects.library.code
              ? " on all synced devices"
              : " in this browser"}{" "}
            and restores the sample.
          </p>
          <button
            className="dark full"
            onClick={() => projects.remove(projects.active?.id)}
          >
            Clear and restore sample
          </button>
        </ModalBox>
      )}
      {modal === "rename" && (
        <ModalBox title="Rename project" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                set({ ...p, title: text.trim() });
                close();
              }
            }}
          >
            <input
              aria-label="Project name"
              maxLength={80}
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            <button className="dark full" disabled={!text.trim()}>
              Save name
            </button>
          </form>
        </ModalBox>
      )}
      {modal === "exclude" && (
        <ModalBox title="Excluded by client" close={close}>
          <Field label="One exclusion per line" value={text} onChange={type} />
          {warning}
          <button
            className="dark full"
            onClick={() => {
              const exclusions = text
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean);
              set({
                ...p,
                ...reset,
                ...reconcileExclusions({ items, exclusions }),
              });
              close();
            }}
          >
            Save exclusions
          </button>
        </ModalBox>
      )}
      {(modal === "new" || modal === "edit" || modal === "reply") && (
        <ModalBox
          title={
            modal === "reply"
              ? "Add client reply"
              : modal === "edit"
                ? "Edit client request"
                : "New request"
          }
          close={close}
        >
          <p>
            {modal === "reply"
              ? "Paste the reply, then choose which changes to accept."
              : "Paste a client message to check its scope."}{" "}
            Remove private details first.
          </p>
          <fieldset disabled={busy}>
            {modal === "new" && (
              <div className="quickExamples">
                <strong>Try a sample</strong>
                {sampleChoices}
              </div>
            )}
            <div className="inputArea">
              <Field
                rows={6}
                label={modal === "reply" ? "Client reply" : "Client message"}
                value={text}
                onChange={type}
                placeholder={
                  modal === "reply"
                    ? "Paste what the client said…"
                    : "Paste a website request from a chat or email…"
                }
              />
              <button
                className="plain paste"
                onClick={() => (text ? type("") : pasteRequest())}
              >
                {text ? (
                  <>
                    <X />
                    Clear
                  </>
                ) : (
                  <>
                    <ClipboardPaste />
                    Paste
                  </>
                )}
              </button>
            </div>
            {pasteError && !text && (
              <small>
                Paste directly into the text box, up to 5,000 characters.
              </small>
            )}
            <div className="row textCount">
              {modal === "reply" && sampleForProject ? (
                <button
                  className="link"
                  onClick={() => type(sampleForProject.reply)}
                >
                  Use sample reply
                </button>
              ) : (
                <span />
              )}
              <small>{text.length} / 5000</small>
            </div>
            {modal === "new" && projects.active && (
              <p>Your current project and baseline will stay in Projects.</p>
            )}
            {modal === "edit" && (
              <p className="warning">
                Reviewing this message replaces the current request, replies and
                edits.{p.baseline && " Your baseline will stay available."}
              </p>
            )}
            {available ? (
              <label className="check aiMode">
                <Sparkles />
                <span>
                  <strong>Review with Gemini</strong>
                  <small id="reviewPrivacy">
                    {useAI
                      ? modal === "reply"
                        ? "On review, only this reply goes to Google. Turn off to skip Google’s check."
                        : "On review, this message goes to Google. Turn off to skip Google’s check."
                      : "Google’s check is off for this tab."}
                  </small>
                </span>
                <input
                  aria-label="Review with Gemini"
                  aria-describedby="reviewPrivacy"
                  type="checkbox"
                  checked={useAI}
                  onChange={(e) => selectReviewMode(e.target.checked)}
                />
              </label>
            ) : (
              <p className="privacy" id="reviewPrivacy" role="status">
                <ShieldCheck />
                {available === null
                  ? "Checking Gemini availability…"
                  : "Local review runs in this browser."}
              </p>
            )}
            <button
              className="primary full"
              aria-describedby="reviewPrivacy"
              disabled={!text.trim() || busy || available === null}
              onClick={review}
            >
              {busy
                ? "Checking with Gemini…"
                : modal === "reply"
                  ? "Review changes"
                  : "Review request"}
              {busy ? <LoaderCircle className="spin" /> : <ArrowRight />}
            </button>
          </fieldset>
        </ModalBox>
      )}
      {modal === "changes" && (
        <ModalBox title="Review changes" close={close}>
          <p>
            Select changes to preview their effect on the brief. Leave
            everything unchecked to save the reply as a note.
          </p>
          <span className="engine">
            {replyEngine === "Checked with Gemini" ? (
              <Sparkles />
            ) : (
              <ShieldCheck />
            )}
            {replyEngine}
          </span>
          <blockquote>{text}</blockquote>
          {suggestions.map((k) => (
            <label className="check change" key={k}>
              <input
                type="checkbox"
                checked={approved.includes(k)}
                onChange={() => toggle(k)}
              />
              <span>
                <b>{labels[k]}</b>
                {items[k].value && <small>Previously · {items[k].value}</small>}
                <span>{pending.items[k].value}</span>
                {pending.items[k].status === "Unclear" && (
                  <small>Unclear · {pending.items[k].reason}</small>
                )}
              </span>
            </label>
          ))}
          {pending.exclusions.map((s, i) => (
            <label className="check change" key={i}>
              <input
                type="checkbox"
                checked={approved.includes("ex" + i)}
                onChange={() => toggle("ex" + i)}
              />
              <span>
                <b>Exclude from work</b>
                {s}
              </span>
            </label>
          ))}
          {!suggestions.length && !pending.exclusions.length && (
            <p>
              No automatic matches. Add a decision below or keep this reply as a
              note.
            </p>
          )}
          <details>
            <summary>Enter a change manually</summary>
            <select
              aria-label="Decision"
              value={manual}
              onChange={(e) => manualReply(e.target.value as Key)}
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
                </option>
              ))}
            </select>
            <input
              aria-label="Updated wording"
              value={value}
              placeholder="Confirmed wording"
              onChange={(e) => write(e.target.value)}
            />
            <button
              className="outline"
              disabled={!value.trim()}
              onClick={() => {
                propose({
                  ...pending,
                  items: {
                    ...pending.items,
                    [manual]: {
                      status: "Confirmed",
                      value: value.trim(),
                      manual: true,
                      source: text.trim(),
                      quote: "",
                      reason: "",
                    },
                  },
                });
                approve(approved.filter((id) => id !== manual));
                write("");
              }}
            >
              Add to review
            </button>
          </details>
          {impact && <ReplyImpact impact={impact} score={score} />}
          {impact && warning}
          <div className="row bottom replyActions">
            <button className="plain" onClick={() => show("reply")}>
              <ArrowLeft />
              Back
            </button>
            <button className="dark" onClick={apply}>
              {approved.length
                ? "Apply changes (" + approved.length + ")"
                : "Save reply only"}
            </button>
          </div>
        </ModalBox>
      )}
      {modal === "decision" && (
        <ModalBox title={labels[key]} close={close}>
          <div className="row evidenceNav">
            <Badge status={draft.status} />
            {position >= 0 && (
              <div className="tools">
                <button
                  className="icon"
                  disabled={
                    position === 0 ||
                    draft.status !== items[key].status ||
                    draft.value !== items[key].value
                  }
                  aria-label="Previous decision"
                  onClick={() => decision(visible[position - 1])}
                >
                  <ChevronLeft />
                </button>
                <small>
                  {position + 1} of {visible.length}
                </small>
                <button
                  className="icon"
                  disabled={
                    position === visible.length - 1 ||
                    draft.status !== items[key].status ||
                    draft.value !== items[key].value
                  }
                  aria-label="Next decision"
                  onClick={() => decision(visible[position + 1])}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          <h3>Source evidence</h3>
          {draft.source ? (
            <blockquote>
              {draft.source.split("\n").map((line, i) => {
                const at = draft.quote ? line.indexOf(draft.quote) : -1;
                return (
                  <div key={i}>
                    {at < 0 ? (
                      line
                    ) : (
                      <>
                        {line.slice(0, at)}
                        <mark>{draft.quote}</mark>
                        {line.slice(at + draft.quote.length)}
                      </>
                    )}
                  </div>
                );
              })}
            </blockquote>
          ) : (
            <p>No source quote for this decision.</p>
          )}
          {draft.options && draft.options.length > 1 && (
            <div
              className="sourceOptions"
              role="group"
              aria-label="Options from the client"
            >
              <h3>Which did the client confirm?</h3>
              <p>Choose the agreed wording or leave this decision open.</p>
              <div>
                {draft.options.map(({ value, quote }) => (
                  <button
                    key={value}
                    disabled={!canSelectOption(key, quote)}
                    className="outline"
                    aria-pressed={
                      draft.status === "Confirmed" && draft.value === value
                    }
                    onClick={() =>
                      edit({ ...draft, value, quote, status: "Confirmed" })
                    }
                  >
                    {draft.status === "Confirmed" && draft.value === value && (
                      <Check />
                    )}
                    {value}
                  </button>
                ))}
              </div>
            </div>
          )}
          {draft.reason && !draft.conflict && draft.status !== "Confirmed" && (
            <p className="warning">{draft.reason}</p>
          )}
          {(blocked ||
            (draft.conflict &&
              draft.value === items[key].value &&
              draft.status !== "Missing")) && (
            <div className="warning">
              <b>Excluded by client</b>
              <div>{blocked || draft.conflict}</div>
              <p>
                Change the decision wording or update the exclusion before
                confirming.
              </p>
              <button
                className="link"
                onClick={() => start("exclude", p.exclusions.join("\n"))}
              >
                Edit exclusions
              </button>
            </div>
          )}
          {items[key].manual && <p>Wording edited by reviewer.</p>}
          <label className="field">
            Decision status
            <select
              value={draft.status}
              onChange={(e) =>
                edit({ ...draft, status: e.target.value as Status })
              }
            >
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {draft.status !== "Missing" && (
            <Field
              label="Decision wording"
              rows={2}
              value={draft.value}
              onChange={(value) =>
                edit({
                  ...draft,
                  value,
                  quote:
                    draft.options?.find((o) => o.value === value.trim())
                      ?.quote ?? draft.quote,
                })
              }
            />
          )}
          {draft.status !== "Confirmed" && (
            <>
              <h3>Ask the client</h3>
              <p>{q(key)}</p>
            </>
          )}
          {key === "flow" && compare && compareButton}
          {(draft.status !== items[key].status ||
            draft.value.trim() !== items[key].value) &&
            warning}
          <button
            className="dark full"
            disabled={
              !!blocked || (draft.status !== "Missing" && !draft.value.trim())
            }
            onClick={() => {
              const f: Finding =
                draft.status === "Missing"
                  ? {
                      status: "Missing",
                      value: "",
                      source: "",
                      quote: "",
                      reason: "",
                    }
                  : {
                      ...draft,
                      value: draft.value.trim(),
                      manual: true,
                      reason: draft.status === "Unclear" ? draft.reason : "",
                    };
              if (
                draft.status === items[key].status &&
                draft.value.trim() === items[key].value &&
                draft.quote === items[key].quote
              ) {
                close();
                return;
              }
              const qs = { ...p.questions };
              delete qs[key];
              set({
                ...p,
                ...reset,
                ...reconcileExclusions({
                  items: { ...items, [key]: f },
                  exclusions: p.exclusions,
                }),
                questions: qs,
              });
              filterBy("All");
              close();
              flash("Decision updated");
            }}
          >
            <Check />
            Save decision
          </button>
        </ModalBox>
      )}
      {modal === "pair" && pair && (
        <ModalBox title="Two-build test" close={close}>
          <p>
            Both builds could fit “{items.feature.value || items.project.value}
            ”. Neither is confirmed until you check with the client.
          </p>
          {pair.map(([name, description], i) => (
            <div className="example" key={name}>
              <h3>
                {i ? "B" : "A"} · {name}
              </h3>
              <p>{description}</p>
            </div>
          ))}
          <h3>Ask the client</h3>
          <blockquote>{q("flow")}</blockquote>
          <button
            className="dark full"
            disabled={!q("flow").trim()}
            onClick={() => copy(q("flow"))}
          >
            <Copy />
            {notice === "Copied to clipboard" ? "Copied" : "Copy question"}
          </button>
        </ModalBox>
      )}
    </>
  );
}
