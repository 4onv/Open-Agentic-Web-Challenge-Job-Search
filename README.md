# Folio

A co-op student can reuse an answer across two applications and decide exactly what reaches the employer. This local prototype uses fictional roles and sample data.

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
- Profile text, notes, drafts, saved answers and receipt copies live in browser storage. Opening a role shares its ID and the workspace identifier. Only the approved fields go to the demo inbox. Chat requests go to the local router.

## Verification

`npm test` runs the form and network tests. With both sites running and Chrome installed, run `npx playwright test tests/flow.spec.ts` for desktop and touch workflows. To check the two sites with the challenge checker from its own repository, run

```sh
node conformance/check_site.mjs http://127.0.0.1:4173/ --local-site
node conformance/check_site.mjs http://127.0.0.1:4174/ --local-site
```

Use fictional data only. Anyone with the workspace link on this machine can access its demo inbox. Production use would require authentication, separate employer permissions, a retention policy, configured public origins, HTTPS and another conformance run on the submitted URL.
