import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  GitCompareArrows,
  LockKeyhole,
  RotateCcw,
} from "lucide-react";
import {
  scopeUpdate,
  type Change,
  type Baseline,
  type Commitments,
} from "../../lib/baseline";
import s from "./baseline.module.css";

const stamp = (saved: Baseline) =>
  new Date(saved.saved).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function BaselineCard({
  saved,
  count,
  open,
}: {
  saved?: Baseline;
  count: number;
  open: () => void;
}) {
  const Icon = count ? GitCompareArrows : LockKeyhole;
  return (
    <button
      className={`card ${s.card} ${count ? s.changed : ""}`}
      onClick={open}
    >
      <span className={s.icon}>
        <Icon />
      </span>
      <span>
        <strong>
          {!saved
            ? "Save baseline"
            : count
              ? count +
                (count === 1 ? " change" : " changes") +
                " since baseline"
              : "View baseline"}
        </strong>
        <small>
          {!saved
            ? "Compare the scope after client replies."
            : count
              ? "Review changes and copy a client update."
              : "Saved " + stamp(saved) + " · No changes"}
        </small>
      </span>
      <ArrowRight />
    </button>
  );
}

function SavedRows({ saved }: { saved: Commitments }) {
  return (
    <dl className={s.rows}>
      {Object.entries(saved.decisions).map(([k, row]) => (
        <div key={k}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      {saved.exclusions.map((line) => (
        <div key={"ex-" + line}>
          <dt>Excluded</dt>
          <dd>{line}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BaselineReview({
  title,
  saved,
  current,
  changes,
  save,
}: {
  title: string;
  saved?: Baseline;
  current: Commitments;
  changes: Change[];
  save: () => void;
}) {
  const [replacing, replace] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fallback, manual] = useState(false);
  const message = scopeUpdate(title, changes);
  const canSave =
    Object.keys(current.decisions).length || current.exclusions.length;
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      manual(true);
    }
  }
  if (!saved || replacing)
    return (
      <div className={s.panel}>
        <p>
          {replacing
            ? "This replaces your previous baseline and clears the comparison. "
            : "Save a copy of the confirmed decisions and exclusions with this project. "}
          You can keep editing the project.
        </p>
        <SavedRows saved={current} />
        <small>
          Open questions, notes and manual brief or checklist edits stay out of
          the comparison.
        </small>
        <div className={s.actions}>
          {replacing && (
            <button className="plain" onClick={() => replace(false)}>
              Cancel
            </button>
          )}
          <button className="dark" onClick={save}>
            <LockKeyhole />
            {replacing ? "Confirm replacement" : "Save baseline"}
          </button>
        </div>
      </div>
    );
  return (
    <div className={s.panel}>
      <div className={s.meta}>
        <LockKeyhole />
        Baseline saved {stamp(saved)}
      </div>
      {changes.length ? (
        <>
          <ol className={s.diff}>
            {changes.map(({ kind, label, before, after }, i) => (
              <li key={i}>
                <div>
                  <strong>{label}</strong>
                  <small data-kind={kind}>{kind}</small>
                </div>
                {before && (
                  <span className={s.before}>Previously · {before}</span>
                )}
                {after && <span>{after}</span>}
                {kind === "Reopened" && <span>Needs confirmation</span>}
                {kind === "Exclusion lifted" && (
                  <span>Check before adding this work.</span>
                )}
              </li>
            ))}
          </ol>
          <p>
            Check whether the budget or launch date needs to change before you
            agree to the new scope.
          </p>
          <details open={fallback}>
            <summary>Preview client update</summary>
            <div className={s.message}>{message}</div>
          </details>
          {fallback && (
            <small role="status">
              Select and copy the update above. Clipboard access is unavailable.
            </small>
          )}
          <button className="dark" onClick={copy}>
            {copied ? <Check /> : <Copy />}
            {copied ? "Update copied" : "Copy client update"}
          </button>
          <details>
            <summary>View saved scope</summary>
            <SavedRows saved={saved} />
          </details>
          {!!canSave && (
            <button className="plain" onClick={() => replace(true)}>
              <RotateCcw />
              Replace baseline
            </button>
          )}
        </>
      ) : (
        <>
          <p>Confirmed decisions and exclusions still match the saved scope.</p>
          <SavedRows saved={saved} />
          <small>
            Add a client reply or edit a decision to see what changes. Manual
            brief and checklist edits are separate.
          </small>
        </>
      )}
    </div>
  );
}
