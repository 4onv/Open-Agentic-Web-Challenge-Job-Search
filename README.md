# Folio

A co-op student can reuse an answer across two applications and decide exactly what reaches the employer. 

## My workspace

[Open the real-job workspace](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/workspace/) or use the link at the top of the practice demo. The public site hosts the app. Each visitor keeps a separate browser workspace. Nothing syncs to the Windows launcher, a team inbox or another device.

1. Try a temporary session, or set a passphrase to encrypt and save your profile, résumé, answers and job tracker in this browser. Keep your passphrase. There is no reset service.
2. In **Discover jobs**, choose a Greenhouse board or paste its public URL. Search the returned roles locally. Swipe left to pass, right to shortlist or up to prepare an application. Buttons and the focused card’s arrow keys offer the same actions. Undo reverses the last pass or save. **Add job** accepts a direct Greenhouse job URL or a manually entered employer posting and form address.
3. Reuse saved examples, edit the documents and use **Save changes**. Uploading a résumé extracts text locally. Keep your original file. Export individual documents as text or use **Print / PDF**. Protect downloaded files and clipboard contents.
4. Review refreshes the [Greenhouse posting](https://docs.greenhouse.io/job-board.html). Changes require another review. Closed or unavailable listings block handoff. For manual entries, check the source, copy any updates and verify the destination yourself. Confirm the exact URL before opening the employer form. No résumé, answer or profile is attached. Complete authentication, uploads and submission on the employer’s site.
5. Use **Track status** after submitting. Applied requires separate confirmation. History records self-reported status and handoff times. A handoff proves only that you approved opening a link.

**Storage and privacy.** Greenhouse requests contain the public board and job identifier. The personal pages never send document text to chat or the practice demo. Site data can be cleared or evicted. Lock after use. Reloading locks a saved workspace and discards a temporary session. The idle limit is 30 minutes. Save before you leave.

In **Storage**, download an encrypted backup. To move to a new browser, select **Restore from backup** and enter the original passphrase. Restore requires a browser without a saved workspace. Backups contain the saved records only. Temporary sessions can be converted to saved workspaces if this browser has none. The encryption key stays in memory while unlocked. Use a trusted browser and device. Anyone controlling your active tab or the code served by the site could access an unlocked session.

When ran locally, provide an initial password to generate a unique username. In future sessions, login using your username and password maintained on a local server.

## Run locally

Use Node.js 24 or newer and npm. From this folder run

```sh
npm ci
npm run dev
```

Open [Folio](http://127.0.0.1:4173/). Use **Employer view** in the header to pair the inbox on port 4174 with this workspace. Opening the second port directly creates a separate workspace. For a fresh demo, use a new browser profile. After editing the client run `npm run build` and refresh. Restart the server for changes to the service or catalog.

**How the two demo sites work**

- [Open the student workspace demo](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/). Use the sample profile or fictional information only.
- GitHub Pages hosts the student workspace and [employer site](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/employer/) in separate paths. Open **Employer view** from the student tab in the same browser. Both pages publish their own network and load the job questions from the employer path. The read-only action bridge returns the selected employer’s current fields after permission. It exposes no submit operation, résumé text or applicant answers. The inbox and form changes live in that browser. Each tester has their own sandbox. Use **Reset demo** to start over.
- For a separate server receiving approved applications, run the two local sites below. The local employer writes approved fields to SQLite. Both modes are simulations with fictional organizations.

## Try it

1. Open the Forma role. Allow the browser to request questions. Your profile supplies your name, email and project. The team description leaves your individual contribution open.
2. Enter “I built the accessible entrance filter and tested it on mobile.” Select **Save to answer bank on review** and choose **Review**.
3. In the employer tab, require a portfolio link for Forma. Submit the original draft. The form should stop, explain the change and request the link. Add a fictional link and review again.
4. Approve the submission and match its receipt to the employer inbox. No application leaves this demo.
5. Start the Sundial role. The form reuses the saved answer for the same project and applies a shorter limit. Edit the proposed answer or decline to send.

## Implementation

- `src/runtime.ts` loads both public manifests, checks the approved peer, and runs a bounded browser tool loop. `network.mjs` publishes the networks and supplies a rules-based local router. The chat handles workspace and form questions. It cannot submit applications.
- `src/model.ts` keeps draft values and their sources together. The answer bank matches an exact project name and a shared contribution field. New drafts read the latest saved answer. Existing drafts retain their own copy.
- The résumé reader extracts up to five pages of selectable text or accepts a text file. It suggests the first line as the name, the first email and a project labeled `Project:`. Verify the fields before saving. It does not perform OCR.
- `catalog.mjs` defines the roles and checks submitted fields. `server.mjs` runs both loopback origins, rechecks requirements and stores a single receipt per workspace and posting in `.local/demo.db`. Retrying an identical request returns the same receipt.
- Profile text, notes, drafts, saved answers and receipt copies live in browser storage. Opening a role shares its ID and the workspace identifier. Only the approved fields go to the demo inbox. The built-in guide uses a rules-based router. Cognizant's Neuro SAN browser modules validate the networks and entry points. See [the included modules](vendor/neuro-san/README.md).
- In chat, **Model settings** lets a visitor supply an Otari key for optional live responses. Requests go directly to Otari with the current message and read-only role data or counts. The key stays in memory for the tab. Never enter personal data in chat. The application approval path is independent of chat.
- **Check employer identity** looks up the demo publisher in the NANDA Index on demand. An absent listing is expected for this sandbox. No profile fields are sent.

## Verification

Run `npm run journey` for the browser workflows, including swipe directions, encrypted backup and restore, conflicting tabs and simulated posting changes. The tests use fictional personal data and intercept employer requests. `npm test` runs the form and network tests. With both sites running and Chrome installed, run `npx playwright test tests/flow.spec.ts` for desktop and touch workflows. To check the two sites with the challenge checker from its own repository, run

```sh
node conformance/check_site.mjs http://127.0.0.1:4173/ --local-site
node conformance/check_site.mjs http://127.0.0.1:4174/ --local-site
```

## Static build

Run `npm run pages` with no overrides to generate the project site in `pages/`. Publish that directory, including `.nojekyll`, at the root of the `gh-pages` branch. To preview locally, set `SITE_URL=http://127.0.0.1:4180` before building, then run `npm run preview`. The build embeds the partner URL, so rebuild without the override before publishing. Set `SITE_URL` to the deployed student URL for the hosted Playwright tests.

The demo has no user accounts. Pages storage is shared by tabs on the same origin. On the local server, anyone with the workspace link can access that demo inbox. A real deployment needs authenticated accounts, separate employer permissions and a retention policy.

## Company gallery and saved searches

Open [My workspace](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/workspace/). The company gallery rotates automatically unless reduced motion is enabled. Open **All 36 companies** to choose a featured job and check its current posting or follow an official careers link. **Use this job** keeps it selected through unlock or temporary entry. Review the posting again and choose **Prepare application** to make a local draft. The employer handles submission.

**Discover jobs → All 36 companies** lets you combine up to six of the 23 public boards. The 13 careers links open the employer’s site directly. You can also type comma-separated Greenhouse board names. Searches filter the combined results in your browser. Save up to 12 searches in your workspace. Reopening a saved search refreshes its boards. Temporary sessions discard searches on exit.

The gallery uses dated public metadata, with no external requests on page load. Run `node scripts/featured.mjs` before a release to update the snapshot, then review `workspace/featured.json`. A failed board leaves the previous snapshot intact. Interactive results cache public listings in memory for three minutes. Refresh skips that cache. The [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html) receives board names and posting IDs only. Company symbols are a subset of [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0) (CC0). Trademarks belong to their owners. Listing a company does not indicate a partnership.

## Experience library

Open **My workspace → Application kit → Experience library** to save a short example. Start with your own words, a résumé line or a bank answer. Mark each as your work or a shared result, then confirm it. Saved workspaces encrypt these examples alongside the existing profile. Older backups can still open. Temporary workspaces forget examples when the session ends.

In a job, use **Build an answer**. Pick a question or type one, set the employer’s character limit and select examples in the order you want them. The preview joins only the text you selected. **Add to draft** keeps supporting references and leaves the answer editable. **Save changes** keeps the draft. Removing an example flags linked answers for review and leaves their text intact.

This integration uses Terry-DDL’s contribution and evidence checks locally. It can flag certain mismatched numbers, names, claims about individual work and missing sources. It cannot verify the truth of your experience. Check every answer before handing it off. No provider key is needed for this workflow.
