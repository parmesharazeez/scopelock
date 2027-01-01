import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CircleHelp,
  MessageSquareText,
  ScanSearch,
  FileCheck2,
  Plus,
  ArrowDown,
  ShieldCheck,
  LockKeyhole,
} from "lucide-react";
import { Example, LandingMenu } from "./landing";
import s from "./landing.module.css";

export const metadata = {
  title: "ScopeLock — Turn client chats into clear project briefs",
  description:
    "Review a website request before you quote. Check the client’s words, clarify what’s missing and build a project brief with an editable checklist.",
};
const steps = [
  {
    icon: MessageSquareText,
    title: "Paste a client message",
    body: "Start with a chat or email about a website. Remove private details and paste the request as written.",
  },
  {
    icon: ScanSearch,
    title: "Check the scope",
    body: "Trace each finding to the client’s words. See what’s confirmed, what’s unclear and what you still need to ask.",
  },
  {
    icon: FileCheck2,
    title: "Build your brief",
    body: "Add the client’s reply and approve each change. Copy or download the brief and deliverables checklist.",
  },
];
const faqs = [
  [
    "What kinds of requests can I review?",
    "ScopeLock is built for website projects described in English. It checks eight decisions, including budget, launch date, site features and who supplies content. You can correct any finding before you share your brief.",
  ],
  [
    "Do I need an account or an API key?",
    process.env.NEXT_PUBLIC_STATIC
      ? "No. This browser-only version runs local checks. Gemini is available on the main Vercel site."
      : "No. Open the dashboard and start with a sample or paste a request. You can also try Gemini without your own key.",
  ],
  [
    "Where does my client’s message go?",
    process.env.NEXT_PUBLIC_STATIC
      ? "Projects save automatically in this browser, even after you close the tab. This version reviews messages in your browser."
      : "Projects save automatically in this browser, even after you close the tab. Sign in with Google to reopen your projects on another device, or choose Projects → Sync devices for a private code. Gemini is on by default when available. Clicking Review request or Review changes sends only the displayed message or reply through our server to Google. Remove private details first. Turn off Review with Gemini to skip Google’s check.",
  ],
  [
    "What if the client changes the scope?",
    "Choose Save baseline before you agree on a quote. ScopeLock compares later decisions and exclusions with that saved scope. Review what changed and copy a summary to confirm the changes with your client.",
  ],
  [
    "Can I send the brief to my client?",
    "Open Brief and choose Client preview. Check the scope and remaining questions, choose whether to include the checklist, then copy the text, download it or print to PDF. You decide when and where to send it.",
  ],
  [
    "What happens if ScopeLock misses something?",
    process.env.NEXT_PUBLIC_STATIC
      ? "Select any decision to correct the wording or status and add a detail the local review missed."
      : "Select any decision to edit its wording or status. Gemini checks for missing details when enabled. Its suggestions stay unconfirmed until you review the evidence.",
  ],
];
const prefix = process.env.NEXT_PUBLIC_BASE_PATH || "";
function Brand() {
  return (
    <Link href="/" aria-label="ScopeLock home" className={s.brand}>
      <img src={prefix + "/icon.svg"} width="36" height="36" alt="" />
      ScopeLock
    </Link>
  );
}
function GetStarted() {
  return (
    <Link className={s.primary} href="/dashboard?new=1" prefetch={false}>
      Review a request <ArrowRight />
    </Link>
  );
}
export default function Home() {
  return (
    <div className={s.site} id="top">
      <header className={s.header}>
        <div className={s.wrap}>
          <Brand />
          <LandingMenu />
          <Link prefetch={false} className={s.dashboard} href="/dashboard">
            Open dashboard <ArrowUpRight />
          </Link>
        </div>
      </header>
      <main className={s.content}>
        <section className={s.hero}>
          <div className={s.wrap}>
            <div className={s.pitch}>
              <div className={s.kicker}>
                <i />
                For freelancers &amp; agencies
              </div>
              <h1>
                Turn client chats
                <br /> into clear briefs.
              </h1>
              <p>
                Paste a website request, spot what’s missing and ask the right
                questions before you quote.
              </p>
              <div className={s.actions}>
                <GetStarted />
                <a className={s.demoLink} href="#example">
                  See an example <ArrowDown />
                </a>
              </div>
              <div className={s.note}>
                <ShieldCheck /> No sign-up needed <span />{" "}
                {process.env.NEXT_PUBLIC_STATIC
                  ? "Local review"
                  : "Local review available"}
              </div>
            </div>
            <div className={s.artwork} aria-hidden="true">
              <Image
                preload
                src={prefix + "/lock.png"}
                alt=""
                width={1672}
                height={941}
                sizes="(max-width: 700px) 148vw, (max-width: 1250px) 95vw, 1090px"
                unoptimized={Boolean(process.env.NEXT_PUBLIC_STATIC)}
              />
              <div className={s.confirm}>
                <CircleCheck />
                Budget confirmed
              </div>
              <div className={s.unclear}>
                <CircleHelp />
                Launch date unclear
              </div>
            </div>
          </div>
        </section>
        <section id="how-it-works" className={s.walk}>
          <div className={s.wrap}>
            <div className={s.sectionTag}>How it works</div>
            <div className={s.steps}>
              {steps.map(({ icon: Icon, title, body }, i) => (
                <article key={title}>
                  <div className={s.path}>
                    <Icon />
                    <span />0{i + 1}
                  </div>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="example" className={s.example}>
          <div className={s.wrap}>
            <div className={s.story}>
              <div className={s.sectionTag}>Interactive example</div>
              <h2>What does “online ordering” mean?</h2>
              <p>
                A WhatsApp button and a full shopping cart can both fit the same
                request. Choose a client reply to see how it changes the work.
              </p>
              <Link href="/dashboard" prefetch={false}>
                Explore the dashboard <ArrowUpRight />
              </Link>
            </div>
            <Example />
          </div>
        </section>
        <section id="faq" className={s.faq}>
          <div className={s.wrap}>
            <div>
              <div className={s.sectionTag}>FAQ</div>
              <h2>Before you start</h2>
            </div>
            <div>
              {faqs.map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <Plus />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className={s.closing}>
          <div className={s.wrap}>
            <LockKeyhole />
            <h2>Know what you’re quoting for.</h2>
            <GetStarted />
          </div>
        </section>
      </main>
      <footer className={s.foot}>
        <div className={s.wrap}>
          <Brand />
          <small>Built by Codeflux</small>
          <Link href="/privacy" style={{ color: "inherit" }}>
            Privacy
          </Link>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
