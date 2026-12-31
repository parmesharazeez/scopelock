import { ArrowLeft, Check, Copy, Download, Printer } from "lucide-react";
import s from "./client-brief.module.css";

type Row = { label: string; value: string };
export type ClientBrief = {
  title: string;
  edited?: string;
  confirmed: Row[];
  excluded: string[];
  questions: Row[];
  tasks: { text: string; done: boolean }[];
};

const noDecisions = "No confirmed decisions yet.";
const noQuestions = "All eight decisions are confirmed.";
const section = (title: string, lines: string[]) =>
  [title, ...lines].join("\n");
const describe = ({ label, value }: Row) =>
  value ? label + ": " + value : label;

export function clientText(doc: ClientBrief) {
  const sections = [doc.title];
  if (doc.edited !== undefined) {
    sections.push(section("Project brief", [doc.edited]));
  } else {
    sections.push(
      section(
        "Confirmed scope",
        doc.confirmed.length ? doc.confirmed.map(describe) : [noDecisions],
      ),
    );
    if (doc.excluded.length)
      sections.push(
        section(
          "Excluded by client",
          doc.excluded.map((line) => "• " + line),
        ),
      );
  }
  sections.push(
    doc.questions.length
      ? section(
          "To be confirmed",
          doc.questions.map((row, i) => i + 1 + ". " + describe(row)),
        )
      : noQuestions,
  );
  if (doc.tasks.length)
    sections.push(
      section(
        "Deliverables checklist",
        doc.tasks.map((task) => (task.done ? "[x] " : "[ ] ") + task.text),
      ),
    );
  return sections.join("\n\n");
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className={s.rows}>
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "To be confirmed"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ClientDocument({ doc }: { doc: ClientBrief }) {
  return (
    <article aria-label="Client brief" className={s.paper}>
      <div className={s.heading}>
        <div className={s.masthead}>
          <span className={s.brand}>
            <img
              alt=""
              width="27"
              height="27"
              src={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/icon.svg"}
            />
            ScopeLock
          </span>
          <span>Project brief</span>
        </div>
        <h1>{doc.title}</h1>
        <div className={s.subtitle}>
          {doc.questions.length
            ? doc.questions.length +
              (doc.questions.length === 1
                ? " decision to confirm"
                : " decisions to confirm")
            : noQuestions}
        </div>
      </div>
      {doc.edited !== undefined ? (
        <section>
          <h2>Project brief</h2>
          <div className={s.edited}>{doc.edited}</div>
        </section>
      ) : (
        <>
          <section>
            <h2>Confirmed scope</h2>
            {doc.confirmed.length ? <Rows rows={doc.confirmed} /> : noDecisions}
          </section>
          {!!doc.excluded.length && (
            <section>
              <h2>Excluded by client</h2>
              <ul className={s.excluded}>
                {doc.excluded.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {!!doc.questions.length && (
        <section>
          <h2>To be confirmed</h2>
          <Rows rows={doc.questions} />
        </section>
      )}
      {!!doc.tasks.length && (
        <section>
          <h2>Deliverables checklist</h2>
          <ul className={s.tasks}>
            {doc.tasks.map(({ text, done }, i) => (
              <li key={i}>
                <span
                  className={s.box}
                  role="img"
                  aria-label={done ? "Complete" : "Pending"}
                >
                  {done && <Check />}
                </span>
                {text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

type Controls = {
  back: () => void;
  copy: () => void;
  download: () => void;
  checklist: boolean;
  toggle: (checked: boolean) => void;
  hasTasks: boolean;
};

export function PreviewControls({
  back,
  copy,
  download,
  checklist,
  toggle,
  hasTasks,
}: Controls) {
  return (
    <div className={s.controls}>
      <button className="plain" onClick={back}>
        <ArrowLeft />
        Back to brief
      </button>
      <h2>Client preview</h2>
      <p>
        Review the details and questions before sharing. Nothing is sent
        automatically.
      </p>
      {hasTasks && (
        <label className={s.option}>
          <input
            type="checkbox"
            checked={checklist}
            onChange={(e) => toggle(e.target.checked)}
          />
          Include deliverables checklist
        </label>
      )}
      <div className={s.actions}>
        <button className="dark" onClick={() => window.print()}>
          <Printer />
          Print / PDF
        </button>
        <button className="outline" onClick={copy}>
          <Copy />
          Copy for client
        </button>
        <button className="outline" onClick={download}>
          <Download />
          Download text
        </button>
      </div>
      <small>For a PDF, select Save as PDF in your print dialog.</small>
    </div>
  );
}
