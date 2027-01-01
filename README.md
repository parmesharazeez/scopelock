# ScopeLock

Codeflux · CodeAtScale Hackathon · Round 2

[Open the live demo](https://scopelock-codeflux.vercel.app/)

ScopeLock helps a freelancer check a website request before quoting. It keeps the client's wording next to eight editable decisions, then turns approved details into a brief and checklist. No signup, account, database or API key is required.

## Try the demo

Start on the [homepage](https://scopelock-codeflux.vercel.app/). Use the interactive example to see how choosing chat orders or website checkout changes the deliverables. **Review a request** opens the new request editor. **Open dashboard** resumes the last project saved in this browser or opens the sample on a first visit.

### Inside the [dashboard](https://scopelock-codeflux.vercel.app/dashboard)

1. Open the clothing brand sample. Look for three confirmed decisions out of eight. Select **modern** to inspect the client’s wording. Close the dialog and choose **Save baseline** to keep a copy of the three confirmed decisions.
2. Open **Two-build test**. Compare chat orders with website checkout. Neither option enters the checklist.
3. Choose **Client questions**. Edit or copy the questions. The order method comes before the visual reference.
4. Choose **Add client reply**, **Use sample reply**, then **Review changes**. Select the order method, product count, content supply and payment exclusion. Leave any unconfirmed AI suggestions unchecked. Check the added and removed tasks under **Brief changes**, then apply them. Open **4 changes since baseline** and preview the client update. **Undo reply** restores the previous project until the next edit or refresh.
5. Open **Brief**. Six decisions should now be confirmed. Look for the shirt and size in the WhatsApp check, online payments in the exclusions, and the launch date and visual reference still open. Select **Client preview**. Read the open questions and toggle the deliverables checklist. Copy the document, download the text or use **Print / PDF** to save a copy.
6. Choose **New request** and try “Build a website with Stripe checkout. No online payments. Launch by 03/04/2027.” Review the flagged decisions. Check that the checklist contains no checkout task and that the questions ask for the month in words.

## Resolve competing answers

Try **Dental clinic → Review request → Launch date**. The client mentioned March 5 and March 10. When the client confirms one, select it and check the highlighted sentence. **Save decision** commits the choice. Closing the dialog leaves the original decision unchanged. An excluded payment option stays blocked. You can still type a correction.

Try “We need a website. Use Stripe or PayPal. Budget 20,000 to 30,000 INR. We need 5-10 pages.” Check both payment choices, the entire budget range and the open page count. The launch date should still be missing.

## Compare a quote with later changes

Save a baseline from the dashboard before agreeing on a quote. Each project can keep one saved baseline. As you review replies and edit decisions, ScopeLock tracks added, changed and reopened decisions as well as newly excluded work and removed exclusions. **Copy client update** prepares a message for the client without sending it.

The comparison uses confirmed decisions and exclusions only. Manual export edits, checklist progress, notes and unconfirmed suggestions stay separate. Editing the original request retains the baseline. Starting a new request keeps the previous project and its baseline available under **Projects**. Clearing a project deletes its baseline. Use **Replace baseline** after agreeing on a revised scope.

## Reopen a project or sync another device

Each reviewed request is saved automatically in this browser. Open **Projects** (the folder icon on a phone) to switch projects, download a backup or import a copy. Backups contain the full project in plain text. The old single-tab project migrates when you reload a tab that still has its session data. Clearing site data or ending a private browsing session can remove local projects.

### Sign in with Google

Choose **Sign in** in the dashboard header (the person icon on a phone). To bring in existing browser or private-code projects, check **Copy projects** before choosing Google. The originals stay in their own library. Sign in with the same Google account on another device to load your account projects automatically. Choose **My account → Sign out** to remove cached account projects on this device. Sync pending changes first.

### Private code option

1. Open **Projects → Sync devices → Create sync code** on a trusted device. This uploads an encrypted copy of all projects. Keep the code in a password manager. Anyone with the code can read, edit and delete your projects. There is no account recovery.
2. On the other device, open the same site, choose **Projects → Sync devices**, paste the code and choose **Connect device**. This combines projects from both devices. Open the project you want from **Saved**.
3. Wait for **Projects synced** before switching devices. Edits save locally first. Sync runs after edits, on reopening the dashboard, on focus and when connectivity returns. Use **Sync now** for an immediate refresh. Concurrent edits preserve both versions. Deletions propagate to connected devices.
4. **Disconnect this browser** removes synced projects and the code from this browser after sync. The encrypted cloud copy and other devices stay connected. The code and local project data are accessible to anyone using the same browser profile.

## Try Gemini on Vercel

Select **Sample project → Bakery → Review request**. When configured, Gemini automatically checks the submitted message for details missed by the local rules. A returned phrase such as “design a custom cake” appears as an unclear suggestion. Select it to inspect the full sentence and decide whether to confirm it. Model output varies. Gemini only fills missing fields and never promotes its own suggestions to confirmed work.

## Run locally

Use Node.js 22.13+ or 24+ and npm. Run these commands in the repository root.

~~~sh
npm ci
npm run dev
~~~

Open http://localhost:3000. To run the optimized server, use npm run build followed by npm start.

~~~sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
~~~

The browser tests start the local server if needed. Set BASE to a deployed URL with a trailing slash to run them against a live app.

## Deployment

The primary demo runs on Vercel with the Next.js preset. Use the Vercel CLI with the linked project to publish changes via vercel deploy --prod. The production demo checks new requests, edits and client replies with Gemini by default. **Review changes** checks just the reply. Select the changes you want to apply or save the reply as a note.

A browser-only export is available via npm run build:static. For project hosting, run NEXT_PUBLIC_BASE_PATH=/scopelock npm run build:static and serve out/ at that path. Static exports support local projects and backup files only. They omit Google sign-in, Gemini and device sync. Add an empty .nojekyll to the exported directory when hosting on GitHub Pages.

## How the review works

- The Next.js App Router renders a React workspace. The interface uses TypeScript, CSS, Lucide icons and locally served Inter and Manrope fonts. The lock, paper and comparison illustrations come from the team's Round 1 proposal.
- lib/scope.ts recognizes common English website requests. Rules keep exact quotes and source sentences, flag tentative or conflicting details and separate exclusions. The eight fields cover project type, main feature, budget, launch date, visual style, user journey, scope size and content responsibility.
- Ordering and booking each have two possible builds. Other topics use an open question. A fixed dependency order prioritizes the core feature and workflow before styling.
- Users approve reply changes individually. The preview and the apply action use the same proposed scope. Matching exclusions can reopen earlier decisions, including when a reply requests a payment method that was previously excluded. Confirmed values populate a draft. Open decisions appear separately. Recalculating a brief after a scope change resets manual export edits and checkmarks.
- Projects and the optional sync code use localStorage. Remove confidential details before pasting. Clear project restores the sample. Questions are copied manually. The app never sends a message to a client.

## Optional server integrations

For optional Google sign-in, configure a Google Identity Services web client with your exact origin in Google Auth Platform. Set GOOGLE_CLIENT_ID to its public client ID. Generate SCOPELOCK_AUTH_SECRET once with `openssl rand -hex 32` and store it as a protected server environment variable. Preserve this value for the lifetime of the deployment. Changing or losing it without first migrating the data makes existing account libraries inaccessible. Only the production origin is registered for this deployment.

ScopeLock verifies Google ID tokens against Google’s public keys and checks the issuer, audience, nonce and verified email. A 30-day encrypted HttpOnly cookie identifies the session. Account sync checks that the signed-in user matches the requested library on every request. ScopeLock derives the storage identifier and browser encryption key separately from the stable Google subject using a server-held secret. This allows account recovery by signing in. The server can derive account keys. Private code libraries continue to use a user-held key and separate storage paths.

For cloud sync, connect a private Vercel Blob store to the deployment and set the server-only BLOB_READ_WRITE_TOKEN. The production site uses private storage in Mumbai. Local development needs a separate token for a testing store to exercise real sync. The browser tests mock storage by default.

In private code mode, the browser generates a 256-bit code, encrypts the library with AES-GCM and sends a derived credential to /api/projects. The server hashes that credential to locate a private blob and uses conditional writes to detect conflicting revisions. Each request is limited to 3 MB including encryption overhead. Larger libraries need to be reduced after exporting backups. Per-instance request limits are best-effort and reset on cold starts. Sync is independent of the Gemini review setting.


Copy .env.example to .env.local and set GEMINI_API_KEY on the server to enable Gemini. **Review request** and **Review changes** send only the displayed message or reply to Google through the server when **Review with Gemini** is selected (on by default). Turning it off disables Google review for this tab, including after a refresh. Opening a sample or typing does not send the message. The server sends numbered sentences, validates structured output with Zod, checks each quoted span against its cited sentence and labels new suggestions unclear. The server retries a temporary provider error (502, 503 or 504) at most once within the original 15-second window. Both attempts count toward the same limit. Quota errors, timeouts and unverifiable answers fall back to local rules. Production uses Gemini 3.1 Flash-Lite. A per-instance guard allows eight Gemini requests per address and 40 total requests per minute on a warm server instance. These limits reset on cold starts and do not span instances. Set provider quotas separately for spend control.

## Limits and verification

English pattern matching can miss unusual phrasing, misunderstand negation or mistake a product price for a budget. Each field holds one decision, so check complex or multi-feature requests manually. The date checks flag ambiguous numeric dates and impossible days in common named, numeric and ISO dates. The app does not resolve regional or relative dates or validate every date format. Exclusion checks cover common project, feature and workflow terms. Review manual edits before sharing. Source matches show evidence, not proof of meaning. Unsubmitted text in a dialog is not saved.

The automated tests include 20 labeled example messages, targeted checks for exclusions, conflicting dates and invalid model evidence, baseline comparisons, and twenty-three browser scenarios at desktop and phone sizes. These are regression checks. The proposed freelancer study and an independent accuracy benchmark have not been run.

## Credits

Project concept and sample workflow by Codeflux. ChatGPT assisted with the original proposal and OpenAI image generation supplied the cover artwork. Codex assisted with implementation, test cases and documentation for this round.
