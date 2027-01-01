import { useRef, useState } from "react";
import {
  Cloud,
  CloudCheck,
  Copy,
  Download,
  FolderOpen,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  Trash2,
  Upload,
  Check,
  Files,
} from "lucide-react";
import { backup, readBackup, type Project } from "../../lib/projects";
import type { useProjects } from "./use-projects";
import { GoogleLogin, AccountPanel, type Account } from "./account";
import "./projects.css";

type Manager = ReturnType<typeof useProjects>;
export function saveLabel({ status, active }: Manager) {
  return {
    loading: "Opening projects…",
    local: active ? "Saved in this browser" : "Sample project",
    pending: "Saved here · Sync pending",
    syncing: "Syncing projects…",
    synced: "Projects synced",
    offline: "Saved here · Retry sync",
    failed: "Couldn’t save changes",
  }[status];
}

export function ProjectLibrary({
  projects,
  project,
  accountView,
  enabled,
  activate,
  unavailable,
}: {
  accountView: boolean;
  enabled: boolean;
  activate: (account?: Account) => void;
  unavailable?: boolean;
  projects: Manager;
  project: Project;
}) {
  const {
    library: { records, code },
    active,
    status,
    busy,
    sync,
    error,
  } = projects;
  const file = useRef<HTMLInputElement>(null);
  const [syncView, view] = useState(accountView || status === "offline");
  const [confirm, ask] = useState("");
  const [query, search] = useState("");
  const [provided, input] = useState("");
  const [visible, reveal] = useState(false);
  const [message, report] = useState("");
  const filtered = records.filter((r) =>
    r.project.title.toLowerCase().includes(query.toLowerCase().trim()),
  );
  const change = (next: boolean) => {
    view(next);
    ask("");
    reveal(false);
    input("");
    report("");
    search("");
  };
  const refresh = (
    <button className="plain" disabled={busy} onClick={() => void sync()}>
      <RefreshCw />
      Sync now
    </button>
  );
  return (
    <section className="projectLibrary">
      {!process.env.NEXT_PUBLIC_STATIC && (
        <div className="projectTabs">
          <button aria-pressed={!syncView} onClick={() => change(false)}>
            <Files />
            Saved ({records.length})
          </button>
          <button aria-pressed={syncView} onClick={() => change(true)}>
            {code ? <CloudCheck /> : <Cloud />}
            {projects.account ? "Account" : "Sync devices"}
          </button>
        </div>
      )}
      {unavailable && (
        <p className="saveProblem" role="alert">
          Can’t check your account. Showing browser projects. Reload to
          reconnect.
        </p>
      )}
      {error && (
        <p className="saveProblem" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {!syncView ? (
        <>
          <div className="libraryInfo">
            <span>
              {code || status === "failed"
                ? saveLabel(projects)
                : "Autosaved in this browser"}
            </span>
            {code && refresh}
          </div>
          {records.length > 4 && (
            <input
              aria-label="Search projects"
              placeholder="Search project names"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {records.length === 0 ? (
            <div className="emptyProjects">
              <FolderOpen size={30} />
              <strong>Your projects start here</strong>
              <small>
                Review a request or edit the sample to save your first project.
              </small>
              <button className="outline" onClick={projects.saveSample}>
                Save current project
              </button>
            </div>
          ) : (
            <div className="savedList">
              {!filtered.length && <p>No matching projects.</p>}
              {filtered.map(({ id, project: p, updated, version }) => (
                <div key={id} className="savedRow">
                  {confirm === version ? (
                    <div className="confirmProject">
                      <strong>
                        Delete “{p.title}”{" "}
                        {code ? "from all synced devices" : "from this browser"}
                        ?
                      </strong>
                      <div>
                        <button className="plain" onClick={() => ask("")}>
                          Cancel
                        </button>
                        <button
                          className="dark"
                          onClick={() => {
                            projects.remove(id);
                            ask("");
                            search("");
                          }}
                        >
                          Delete project
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        className="savedProject"
                        aria-label={"Open " + p.title}
                        onClick={() =>
                          projects.open({ id, project: p, updated, version })
                        }
                      >
                        <strong>{p.title}</strong>
                        <small>
                          {active?.id === id && <b>Current · </b>}
                          {
                            Object.values(p.items).filter(
                              (f) => f.status === "Confirmed",
                            ).length
                          }
                          /8 confirmed ·{" "}
                          {new Date(updated).toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </small>
                      </button>
                      <button
                        className="icon"
                        aria-label={"Back up " + p.title}
                        title="Download project backup"
                        onClick={() => backup(p)}
                      >
                        <Download />
                      </button>
                      <button
                        className="icon"
                        aria-label={"Delete " + p.title}
                        title="Delete project"
                        onClick={() => ask(version)}
                      >
                        <Trash2 />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="projectTools">
            <button className="plain" onClick={() => file.current?.click()}>
              <Upload />
              Import backup
            </button>
            <button className="plain" onClick={() => backup(project)}>
              <Download />
              Back up current
            </button>
            <input
              ref={file}
              type="file"
              hidden
              accept=".json,application/json"
              aria-label="Import project file"
              onChange={async (e) => {
                const upload = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (!upload) return;
                try {
                  if (upload.size > 6_000_000) throw Error();
                  projects.importProject(readBackup(await upload.text()));
                } catch {
                  report("Choose a valid ScopeLock project backup under 6 MB.");
                }
              }}
            />
          </div>
          <small>
            Backups contain the full project in plain text. Keep them private.
            Clearing site data removes local copies.
          </small>
        </>
      ) : (
        <>
          {projects.account ? (
            <>
              <div className="libraryInfo">
                <span role="status">{saveLabel(projects)}</span>
                {refresh}
              </div>
              <AccountPanel
                projects={projects}
                activate={() => activate()}
                account={projects.account}
              />
            </>
          ) : (
            <>
              {enabled && (
                <GoogleLogin projects={projects} activate={activate} />
              )}
              {enabled && (
                <div className="alternative">
                  {code ? "Private code library" : "Or use a private code"}
                </div>
              )}
              <div className="syncIntro">
                <span>
                  <LockKeyhole />
                </span>
                <div>
                  <strong>
                    {code
                      ? "This device is connected"
                      : enabled
                        ? "Sync with a code"
                        : "Take your projects with you"}
                  </strong>
                  <small>
                    {code
                      ? "Wait for Projects synced before switching devices. Use Sync now to check for updates."
                      : "ScopeLock encrypts all current and future projects in your browser before syncing them to Vercel. Connect only on trusted devices."}
                  </small>
                </div>
              </div>
              {!code ? (
                <>
                  <p>
                    Anyone with your code can read, change or delete your
                    projects. Save it somewhere safe. We can’t recover a lost
                    code.
                  </p>
                  <button
                    className="dark syncButton"
                    disabled={busy || status === "failed"}
                    onClick={async () => {
                      if (await sync("create")) reveal(true);
                    }}
                  >
                    <KeyRound />
                    Create sync code
                  </button>
                  <form
                    className="joinLibrary"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (await sync("join", provided)) change(false);
                    }}
                  >
                    <label htmlFor="enterCode">
                      <strong>Already have a code?</strong>
                    </label>
                    <input
                      id="enterCode"
                      type="password"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="Paste your private sync code"
                      value={provided}
                      onChange={(e) => input(e.target.value)}
                    />
                    <small>
                      Connecting combines this browser’s projects with the
                      synced library.
                    </small>
                    <button
                      className="outline syncButton"
                      disabled={!provided.trim() || busy || status === "failed"}
                    >
                      Connect device
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <div className="libraryInfo">
                    <span role="status">{saveLabel(projects)}</span>
                    {refresh}
                  </div>
                  <p>
                    On your other device, open Projects → Sync devices and enter
                    this code. Anyone with it can read, change or delete your
                    projects. Keep a private copy for recovery.
                  </p>
                  {visible && (
                    <input
                      readOnly
                      aria-label="Private sync code"
                      value={code}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                  <div className="codeTools">
                    <button
                      className="outline"
                      onClick={() => reveal(!visible)}
                    >
                      {visible ? "Hide code" : "Show code"}
                    </button>
                    <button
                      className="dark"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(code);
                          report("Code copied");
                        } catch {
                          reveal(true);
                          report("Select the code and copy it manually.");
                        }
                      }}
                    >
                      {message === "Code copied" ? <Check /> : <Copy />}Copy
                      code
                    </button>
                  </div>
                  {confirm === "disconnect" ? (
                    <div className="confirmProject">
                      <p>
                        This removes the code and all synced projects from this
                        browser. Save your code first to reconnect. Your cloud
                        copy will stay available.
                      </p>
                      <div>
                        <button className="plain" onClick={() => ask("")}>
                          Cancel
                        </button>
                        <button
                          className="dark"
                          disabled={busy || status !== "synced"}
                          onClick={projects.disconnect}
                        >
                          Remove local copies
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="plain disconnect"
                      disabled={busy || status !== "synced"}
                      onClick={() => ask("disconnect")}
                    >
                      Disconnect this browser
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
