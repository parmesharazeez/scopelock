import Link from "next/link";
export const metadata = { title: "Privacy | ScopeLock" };
export default function Privacy() {
  return (
    <main
      style={{
        maxWidth: 690,
        padding: "52px 24px",
        margin: "auto",
        lineHeight: 1.7,
      }}
    >
      <Link href="/" style={{ color: "inherit" }}>
        ← ScopeLock
      </Link>
      <h1 style={{ marginBlock: 30 }}>Privacy at ScopeLock</h1>
      <p>
        ScopeLock is a Codeflux project for reviewing client requests. You can
        use it without an account. Remove confidential information before
        reviewing a request.
      </p>
      <h2>Browser projects</h2>
      <p>
        This browser stores reviewed requests, replies, decisions, saved
        baselines, briefs and checklist edits. Anyone using your browser profile
        may see these copies. Clear site data to remove local projects.
        Downloaded backups are plain text and remain on your device.
      </p>
      <h2>Sign in with Google</h2>
      <p>
        Google handles the sign-in screen. ScopeLock verifies your Google
        identity, uses a stable account identifier to locate your projects and
        displays your email. An encrypted session cookie keeps you signed in for
        up to 30 days. ScopeLock does not request access to Gmail, Drive or your
        contacts.
      </p>
      <p>
        If you choose to copy earlier projects into your account, their
        originals remain separate. Sign out to remove the account’s cached
        projects from this browser. On a shared computer, also clear any local
        projects and downloads.
      </p>
      <h2>Project sync and deletion</h2>
      <p>
        ScopeLock encrypts projects in your browser before uploading them to
        private Vercel storage. For Google accounts, ScopeLock manages the
        encryption key so you can restore projects by signing in. For code-based
        sync, keep the private code safe. Anyone with that code can access its
        library.
      </p>
      <p>
        Cloud projects remain until you delete them in Projects. Wait for the
        sync confirmation so the deletion reaches your other connected devices.
        Signing out or disconnecting alone leaves cloud copies intact. Hosting
        providers may retain operational logs and backups for a limited period.
      </p>
      <h2>Gemini and service providers</h2>
      <p>
        With Gemini review enabled, clicking Review request or Review changes
        sends the displayed request or reply to Google for analysis. You can
        turn this off separately from sign-in. ScopeLock uses Google for
        identity and optional review, and Vercel for hosting and storage. We do
        not sell your data or use Google account information for advertising.
      </p>
      <h2>Questions or deletion requests</h2>
      <p>
        Contact Codeflux at{" "}
        <a href="mailto:parmesharazeez@gmail.com">parmesharazeez@gmail.com</a>.
        Never send passwords or private sync codes.
      </p>
    </main>
  );
}
