# Release documentation

- In the same change, update the affected public guide in `lib/docs.ts`: where to find the feature, inputs, meaning of results, and any provider or coverage limit.
- Add a user-facing Changelog entry dated `YYYY-MM-DD` (UTC release date). Newest date first; on the same date, newest release first. Link to the guide. Describe the visible change, not only the commit or ticket.
- Do not list features that are hidden, disabled, experimental only, or not verified for the audience. Optional input/provider workflows must identify the dependency. Keep internal implementation details in engineering notes.
- Before publication, build Firebase Hosting, check public SEO and docs, verify the feature through the expected UX, and check the live guide and date after rollout.
