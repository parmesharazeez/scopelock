import { useEffect, useRef, useState } from "react";
import { LogOut, CloudCheck, ShieldCheck } from "lucide-react";
import { librarySchema, emptyLibrary, mergeProjects } from "../../lib/projects";
import type { useProjects } from "./use-projects";

export type Account = { email: string; id: string; key: string };
const changeKey = "scopelock:auth-event";
const guest = "scopelock:library:v2";
export function libraryKey(account?: Account) {
  return account ? guest + ":" + account.id : guest;
}
function notifyTabs() {
  try {
    localStorage.setItem(changeKey, crypto.randomUUID());
  } catch {}
}
export function useAccount() {
  const [state, set] = useState<{
    enabled: boolean;
    account?: Account;
    unavailable?: boolean;
  } | null>(null);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_STATIC) {
      set({ enabled: false });
      return;
    }
    let active = true;
    fetch("/api/account", {
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (active)
          set({ enabled: data.enabled, account: data.account ?? undefined });
      })
      .catch(() => {
        if (active) set({ enabled: false, unavailable: true });
      });
    function changed(e: StorageEvent) {
      if (e.key === changeKey) location.reload();
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  return {
    state,
    activate: (account?: Account) => {
      set({ enabled: true, account });
      notifyTabs();
    },
  };
}

type GoogleAPI = {
  initialize: (options: {
    client_id: string;
    nonce: string;
    callback: (data: { credential: string }) => void;
    auto_select: boolean;
  }) => void;
  renderButton: (target: HTMLElement, options: object) => void;
  disableAutoSelect: () => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleAPI } };
  }
}
let loading: Promise<void> | undefined;
function google() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loading)
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loading = undefined;
        reject(Error());
      };
      document.head.append(script);
    });
  return loading;
}
async function request(payload?: object) {
  const response = await fetch("/api/account", {
    method: payload ? "POST" : "DELETE",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error();
  return response.json();
}
function copyGuest(account: Account) {
  const local = librarySchema.parse(
    JSON.parse(localStorage.getItem(guest) ?? "null"),
  );
  const destination = libraryKey(account);
  const data = librarySchema.parse(
    JSON.parse(
      localStorage.getItem(destination) ?? JSON.stringify(emptyLibrary()),
    ),
  );
  const { records } = mergeProjects(local.records, data.records, {});
  localStorage.setItem(destination, JSON.stringify({ ...data, records }));
}
type Manager = ReturnType<typeof useProjects>;
export function GoogleLogin({
  projects,
  activate,
}: {
  projects: Manager;
  activate: (account: Account) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [retry, again] = useState(0);
  const [failed, fail] = useState(false);
  const [waiting, wait] = useState(true);
  const copy = useRef<HTMLInputElement>(null);
  const count = projects.library.records.length;
  useEffect(() => {
    let active = true;
    const element = host.current!;
    element.replaceChildren();
    fail(false);
    wait(true);
    const timeout = setTimeout(() => {
      if (active) fail(true);
    }, 16000);
    Promise.all([request({ challenge: true }), google()])
      .then(([challenge]) => {
        if (!active) return;
        const api = window.google!.accounts.id;
        api.initialize({
          client_id: challenge.clientId,
          nonce: challenge.nonce,
          auto_select: false,
          callback: async ({ credential }) => {
            if (!active) return;
            const include = copy.current?.checked;
            wait(true);
            try {
              const { account } = await request({ credential });
              if (include) {
                try {
                  copyGuest(account);
                } catch {
                  window.alert(
                    "The local projects could not be copied. Your originals are still in this browser. Sign out to access them.",
                  );
                }
              }
              activate(account);
            } catch {
              if (active) fail(true);
            }
          },
        });
        api.renderButton(element, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "signin_with",
          width: Math.min(360, element.clientWidth - 4),
        });
        clearTimeout(timeout);
        wait(false);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [retry]);
  return (
    <div className="googlePanel">
      <strong>Pick up on any device</strong>
      <p>
        Sign in with the same Google account to open your projects on another
        device. No sync code needed.
      </p>
      {count > 0 && (
        <label className="copyLocal">
          <input type="checkbox" ref={copy} disabled={waiting} />
          <span>
            Copy {count} {count === 1 ? "project" : "projects"} from{" "}
            {projects.library.code ? "my code library" : "this browser"} into my
            account
            <small>
              Originals stay separate and remain accessible after sign-out.
            </small>
          </span>
        </label>
      )}
      {failed ? (
        <p role="alert">
          Couldn’t sign in. Check your connection and allow Google sign-in.{" "}
          <button className="link" onClick={() => again((n) => n + 1)}>
            Try again
          </button>
        </p>
      ) : waiting ? (
        <small role="status">Connecting to Google…</small>
      ) : null}
      <div
        className="googleButton"
        ref={host}
        style={{ visibility: waiting || failed ? "hidden" : "visible" }}
      />
      <small>
        <ShieldCheck size={14} /> Use a trusted device.{" "}
        <a href="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy
        </a>
      </small>
    </div>
  );
}
export function AccountPanel({
  account,
  activate,
  projects,
}: {
  account: Account;
  activate: () => void;
  projects: Manager;
}) {
  const [error, report] = useState(false);
  const [leaving, leave] = useState(false);
  const pending =
    projects.library.records.length !==
      Object.keys(projects.library.synced).length ||
    projects.library.records.some(
      (r) => projects.library.synced[r.id] !== r.version,
    );
  return (
    <div className="googlePanel">
      <CloudCheck size={28} color="#c43a08" />
      <strong>{account.email}</strong>
      <p>
        Projects sync automatically to this account. To open them elsewhere,
        sign in with the same Google account.
      </p>
      <small>
        Signing out removes this account’s saved copies from this browser.
        Projects saved before sign-in stay separate.
      </small>
      {pending && (
        <p role="status">Sync your latest changes before signing out.</p>
      )}
      {error && (
        <p role="alert">Couldn’t sign out. Check your connection and retry.</p>
      )}
      <button
        className="outline"
        disabled={leaving || projects.busy || pending}
        onClick={async () => {
          leave(true);
          try {
            await request();
            localStorage.removeItem(libraryKey(account));
            window.google?.accounts.id.disableAutoSelect();
            activate();
          } catch {
            leave(false);
            report(true);
          }
        }}
      >
        <LogOut />
        Sign out
      </button>
    </div>
  );
}
