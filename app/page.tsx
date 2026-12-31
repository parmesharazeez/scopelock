"use client";
import { useState, useRef, useEffect, ReactNode } from "react";
import {
  ArrowRight,
  Plus,
  ScanSearch,
  MessagesSquare,
  FileText,
  CircleHelp,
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
  GitFork,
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
  sample,
  sampleReply,
  brief,
  info,
  keys,
  states,
  type Key,
  type Finding,
  type Analysis,
  type Status,
} from "../lib/scope";

type Project = Analysis & {
  title: string;
  request: string;
  replies: string[];
  questions: Partial<Record<Key, string>>;
  body?: string;
  tasks?: string;
  checked: number[];
  demo: boolean;
};
type Tab = "Review" | "Questions" | "Brief";
type Modal =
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
const initial = make(sample, undefined, true);
const storage = "scopelock:tab:v1";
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
  const [p, set] = useState<Project>(initial);
  const [tab, go] = useState<Tab>("Review");
  const [modal, show] = useState<Modal>(null);
  const [filter, filterBy] = useState<Status | "All">("All");
  const [active, hover] = useState<Key>();
  const [key, choose] = useState<Key>("project");
  const [draft, edit] = useState<Finding>(initial.items.project);
  const [text, type] = useState("");
  const [pending, propose] = useState<Analysis>(initial);
  const [approved, approve] = useState<string[]>([]);
  const [notice, notify] = useState("");
  const [ready, loaded] = useState(false);
  const [available, enable] = useState(false);
  const [useAI, opt] = useState(false);
  const [busy, wait] = useState(false);
  const [manual, manualReply] = useState<Key>("flow");
  const [value, write] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storage);
      if (saved) set(JSON.parse(saved));
    } catch {}
    loaded(true);
    if (!process.env.NEXT_PUBLIC_STATIC)
      fetch("/api/analyze")
        .then((r) => r.json())
        .then((r) => enable(r.available === true))
        .catch(() => {});
  }, []);
  useEffect(() => {
    if (ready)
      try {
        sessionStorage.setItem(storage, JSON.stringify(p));
      } catch {
        flash("Tab storage unavailable. Download your brief before leaving.");
      }
  }, [ready, p]);
  function flash(msg: string) {
    notify(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3400);
  }
  function navigate(t: Tab) {
    go(t);
    filterBy("All");
    hover(undefined);
    window.scrollTo(0, 0);
  }
  const { items } = p;
  const { labels, questions, pair, store, booking } = info(items);
  const { open, body, tasks } = brief(p);
  const score = 8 - open.length;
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
  const output =
    p.title + "\n\n" + briefBody + "\n\nTo be confirmed\n" + undecided;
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
    show(m);
    opt(false);
    approve([]);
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
  function replace(project: Project) {
    set(project);
    navigate("Review");
    show(null);
  }
  async function review() {
    wait(true);
    let result = analyze(text.trim());
    if (useAI)
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.trim(), consent: true }),
        });
        if (!res.ok) throw Error();
        result = await res.json();
      } catch {
        flash("Gemini unavailable. Used local review instead.");
      }
    wait(false);
    if (modal !== "reply") {
      replace(make(text.trim(), result, text.trim() === sample));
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
    propose(result);
    show("changes");
  }
  function apply() {
    if (!approved.length) {
      replace({ ...p, replies: [...p.replies, text.trim()] });
      flash("Reply saved without changes");
      return;
    }
    const updated = { ...items };
    for (const k of keys)
      if (approved.includes(k)) updated[k] = pending.items[k];
    const additions = pending.exclusions.filter((_, i) =>
      approved.includes("ex" + i),
    );
    const exclusions = [...p.exclusions, ...additions];
    for (const k of ["feature", "flow"] as Key[]) {
      const old = updated[k];
      const contradiction = additions.find(
        (s) =>
          s.toLowerCase().includes(old.value.toLowerCase()) ||
          (/checkout|online payments?|stripe|razorpay|paypal/i.test(
            old.value,
          ) &&
            /checkout|online payments?|stripe|razorpay|paypal/i.test(s)),
      );
      if (contradiction && old.status === "Confirmed")
        updated[k] = {
          ...old,
          status: "Unclear",
          reason:
            "A new exclusion may contradict this decision. Verify with the client.",
          source: old.source + "\n" + contradiction,
        };
    }
    replace({
      ...p,
      ...reset,
      items: updated,
      exclusions,
      replies: [...p.replies, text.trim()],
      questions: {},
    });
    flash(
      approved.length
        ? "Approved changes applied"
        : "Reply saved without changes",
    );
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
      new Blob([output + "\n\nDeliverables checklist\n" + checks], {
        type: "text/plain;charset=utf-8",
      }),
    );
    a.download =
      (p.title.replace(/[^\w -]/g, "") || "ScopeLock") + " - brief.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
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
      <span className="compareIcon">
        <GitFork />
      </span>
      <span>
        <strong>Two-build test</strong>
        <small>
          Compare two ways to build {store ? "ordering" : "booking"}
        </small>
      </span>
      <ArrowUpRight />
    </button>
  );
  const replyButton = (
    <button className="outline full" onClick={() => start("reply")}>
      <MessageSquarePlus />
      Add client reply
    </button>
  );
  return (
    <>
      <header>
        <div className="shell header">
          <button className="logo" onClick={() => navigate("Review")}>
            <img
              src={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/icon.svg"}
              alt=""
              width="35"
              height="35"
            />
            ScopeLock
          </button>
          <nav>
            {nav.map(([name, Icon]) => (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                onClick={() => navigate(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="actions">
            <button
              className="icon"
              title="How it works"
              aria-label="How it works"
              onClick={() => show("help")}
            >
              <CircleHelp size={21} />
            </button>
            <span className="divider" />
            <button className="dark" onClick={() => start("new")}>
              <Plus />
              New request
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="titleRow">
          <div className="title">
            <h1>{p.title}</h1>
            <button
              className="icon"
              aria-label="Rename project"
              onClick={() => start("rename", p.title)}
            >
              <PenLine size={17} />
            </button>
            {p.demo && <span className="sample">Sample</span>}
          </div>
          {tab === "Review" ? (
            <button
              className="primary"
              onClick={() => navigate(open.length ? "Questions" : "Brief")}
            >
              {open.length ? "Client questions" : "View brief"}
              <ArrowRight />
            </button>
          ) : tab === "Questions" ? (
            <button className="primary" onClick={() => navigate("Brief")}>
              View brief
              <ArrowRight />
            </button>
          ) : (
            <button className="primary" onClick={download}>
              <Download />
              Download brief
            </button>
          )}
        </div>
        <div className={"columns " + tab}>
          <aside>
            <div
              className="progress"
              style={{
                backgroundImage:
                  "url(" +
                  (process.env.NEXT_PUBLIC_BASE_PATH || "") +
                  "/lock.png)",
              }}
              aria-label={score + " of 8 decisions confirmed"}
            >
              <div className="eyebrow">Scope clarity</div>
              <div className="score">
                {score}
                <span>/ 8</span>
              </div>
              <div className="progressText">decisions confirmed</div>
              <div className="bars">
                {keys.map((k, i) => (
                  <i key={k} className={i < score ? "solid" : ""} />
                ))}
              </div>
            </div>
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
                  <div className="legend">
                    <span>Confirmed</span>
                    <span>Unclear</span>
                  </div>
                  {replyButton}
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
          </aside>
          <div className="mainCol">
            {tab === "Review" && (
              <>
                <section className="card review">
                  <div className="reviewHead">
                    <h2>
                      <ScanSearch />
                      Scope review
                    </h2>
                    <div className="filters">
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
                    </div>
                  </div>
                  <div className="decisions">
                    {keys
                      .filter(
                        (k) => filter === "All" || items[k].status === filter,
                      )
                      .map((k) => {
                        const f = items[k],
                          Icon = icons[k];
                        return (
                          <button
                            key={k}
                            className="decision"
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
                              <strong>{labels[k]}</strong>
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
              <section className="card pad">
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
                    ? "Ask the highest-impact questions first. Edit any question before copying."
                    : "All decisions confirmed. Your brief is ready to review."}
                </p>
                {open.map((k, i) => (
                  <div className="question" key={k}>
                    <div className="row">
                      <strong>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        {labels[k]}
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
                    <button className="outline" onClick={() => copy(output)}>
                      <Copy />
                      Copy brief
                    </button>
                  </div>
                  <textarea
                    className="brief"
                    aria-label="Project brief"
                    value={briefBody}
                    rows={Math.max(5, briefBody.split("\n").length + 2)}
                    onChange={(e) => set({ ...p, body: e.target.value })}
                  />
                  <p>
                    <b>To be confirmed</b>
                    <br />
                    {undecided}
                  </p>
                </section>
                <section className="card pad">
                  <div className="row">
                    <h2>
                      <ClipboardList />
                      Deliverables
                    </h2>
                    <button
                      className="outline"
                      disabled={!checks}
                      onClick={() => copy(checks)}
                    >
                      <Copy />
                      Copy checklist
                    </button>
                  </div>
                  <p>
                    Only confirmed work is included. Edit one task per line.
                  </p>
                  <textarea
                    aria-label="Deliverables checklist"
                    placeholder="Confirm a deliverable in Review or add your own."
                    rows={Math.max(3, list.length + 1)}
                    value={taskText}
                    onChange={(e) =>
                      set({ ...p, tasks: e.target.value, checked: [] })
                    }
                  />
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
                      {s}
                    </label>
                  ))}
                  <div className="row bottom">
                    <button
                      className="plain"
                      disabled={!dirty}
                      onClick={() => set({ ...p, ...reset })}
                    >
                      <Undo2 />
                      Reset edits
                    </button>
                    <button className="outline" onClick={() => window.print()}>
                      <Printer />
                      Print / PDF
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
        <footer>
          <span>
            <ShieldCheck />
            Saved in this tab only
          </span>
          <button className="plain" onClick={() => show("clear")}>
            <Trash2 />
            Clear project
          </button>
        </footer>
      </main>
      <div className="print">
        <pre>{output + "\n\nDeliverables checklist\n" + checks}</pre>
      </div>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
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
          <h3>2. Resolve open decisions</h3>
          <p>
            Compare possible builds, copy your questions into chat, then add the
            client’s reply. Select only the changes you approve.
          </p>
          <h3>3. Share your brief</h3>
          <p>
            Edit the brief and checklist, copy them or download a text file.
            Save a PDF using Print. Your project stays in this tab until you
            replace or clear it.
          </p>
          <button className="dark full" onClick={close}>
            Got it
          </button>
        </ModalBox>
      )}
      {modal === "clear" && (
        <ModalBox title="Clear this project?" close={close}>
          <p>
            This removes your request, replies and edits from this tab and
            restores the sample.
          </p>
          <button className="dark full" onClick={() => replace(initial)}>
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
              set({
                ...p,
                ...reset,
                exclusions: text
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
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
            Remove private details before reviewing.{" "}
            {modal !== "reply" &&
              (modal === "edit" || !p.demo || p.replies.length > 0 || dirty
                ? "Reviewing again replaces this project and all its edits."
                : "")}
          </p>
          <fieldset disabled={busy}>
            <Field
              rows={7}
              label={modal === "reply" ? "Client reply" : "Client message"}
              value={text}
              onChange={type}
              placeholder={
                modal === "reply"
                  ? "Paste what the client said…"
                  : "Paste a website request from a chat or email…"
              }
            />
            <div className="row">
              <button
                className="link"
                onClick={() => type(modal === "reply" ? sampleReply : sample)}
              >
                Use sample {modal === "reply" ? "reply" : "request"}
              </button>
              <small>{text.length} / 5000</small>
            </div>
            {available && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={useAI}
                  onChange={(e) => opt(e.target.checked)}
                />
                Send the text above to Gemini for additional suggestions
              </label>
            )}
            <p className="privacy">
              <ShieldCheck />
              {useAI
                ? "Only the text above will be sent, split into numbered sentences."
                : "Local review runs in this browser."}
            </p>
            <button
              className="primary full"
              disabled={!text.trim() || busy}
              onClick={review}
            >
              {busy
                ? "Reviewing…"
                : modal === "reply"
                  ? "Review changes"
                  : "Review request"}
              <ArrowRight />
            </button>
          </fieldset>
        </ModalBox>
      )}
      {modal === "changes" && (
        <ModalBox title="Review changes" close={close}>
          <p>
            Tick each change you approve. Unchecked decisions stay as they are.
          </p>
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
          {warning}
          <div className="row bottom">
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
          <div className="row">
            <h3>Source evidence</h3>
            <Badge status={items[key].status} />
          </div>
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
          {draft.reason && <p className="warning">{draft.reason}</p>}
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
              onChange={(value) => edit({ ...draft, value })}
            />
          )}
          {draft.status !== "Confirmed" && (
            <>
              <h3>Ask the client</h3>
              <p>{q(key)}</p>
            </>
          )}
          {key === "flow" && compare && compareButton}
          {warning}
          <button
            className="dark full"
            disabled={draft.status !== "Missing" && !draft.value.trim()}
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
              const qs = { ...p.questions };
              delete qs[key];
              set({
                ...p,
                ...reset,
                items: { ...items, [key]: f },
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
            Copy question
          </button>
        </ModalBox>
      )}
    </>
  );
}
