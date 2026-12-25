# Folio

A co-op student can reuse an answer across two applications and decide exactly what reaches the employer. [Open the demo](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/). Use the sample profile or fictional information only.

**How the two versions work**

- GitHub Pages hosts the student workspace and [employer site](https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search/employer/) in separate paths. Open **Employer view** from the student tab in the same browser. Both pages publish their own network and load the job questions from the employer path. The read-only action bridge returns the selected employer’s current fields after permission. It exposes no submit operation, résumé text or applicant answers. The inbox and form changes live in that browser. Each tester has their own sandbox. Use **Reset demo** to start over.
- For a separate server receiving approved applications, run the two local sites below. The local employer writes approved fields to SQLite. Both modes are simulations with fictional organizations.

## Run locally

Use Node.js 24 or newer and npm. From this folder run

```sh
npm ci
npm run dev
```

Open [Folio](http://127.0.0.1:4173/). Use **Employer view** in the header to pair the inbox on port 4174 with this workspace. Opening the second port directly creates a separate workspace. For a fresh demo, use a new browser profile. After editing the client run `npm run build` and refresh. Restart the server for changes to the service or catalog.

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

`npm test` runs the form and network tests. With both sites running and Chrome installed, run `npx playwright test tests/flow.spec.ts` for desktop and touch workflows. To check the two sites with the challenge checker from its own repository, run

```sh
node conformance/check_site.mjs http://127.0.0.1:4173/ --local-site
node conformance/check_site.mjs http://127.0.0.1:4174/ --local-site
```

## Static build

Run `npm run pages` with no overrides to generate the project site in `pages/`. Publish that directory, including `.nojekyll`, at the root of the `gh-pages` branch. To preview locally, set `SITE_URL=http://127.0.0.1:4180` before building, then run `npm run preview`. The build embeds the partner URL, so rebuild without the override before publishing. Set `SITE_URL` to the deployed student URL for the hosted Playwright tests.

The demo has no user accounts. Pages storage is shared by tabs on the same origin. On the local server, anyone with the workspace link can access that demo inbox. A real deployment needs authenticated accounts, separate employer permissions and a retention policy.
