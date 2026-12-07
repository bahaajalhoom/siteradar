# Release documentation

- In the same change, update the affected public guide in `lib/docs.ts`: where to find the feature, inputs, meaning of results, and any provider or coverage limit.
- Add a user-facing Changelog entry dated `YYYY-MM-DD` (UTC release date). Newest date first; on the same date, newest release first. Link to the guide. Describe the visible change, not only the commit or ticket.
- Do not list features that are hidden, disabled, experimental only, or not verified for the audience. Optional input/provider workflows must identify the dependency. Keep internal implementation details in engineering notes.
- Before publication, build Firebase Hosting, check public SEO and docs, verify the feature through the expected UX, and check the live guide and date after rollout.

## Keep both documentation languages in sync

- For each change to `lib/docs.ts`, update the Arabic title, description, body and link labels in `lib/docs-ar-data.json`. Match sections by their exact English title; include the UTC date in the key for changelog entries, not in the Arabic title. Use the same links and section order.
- After reviewing the translation against the changed source, refresh its `source` digest. To print the current digest for a guide, replace `audit-v2` below with its slug:

  ```sh
  node --input-type=module -e 'import {createHash} from "node:crypto"; import {docs} from "./lib/docs.ts"; console.log(createHash("sha256").update(JSON.stringify(docs.find(g=>g.slug==="audit-v2"))).digest("hex"));'
  ```

- Run the localization test and `node scripts/check-docs.mjs` after building Hosting. The browser test checks every guide in Arabic, localized search and a switch back to English. Do not change only the digest to skip translating a source change.
