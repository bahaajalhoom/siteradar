# AEO and AIO: current implementation baseline

This is a maintainer note about existing behavior, not a list of shipped capabilities.

| Surface | Evidence currently collected | What it cannot establish |
| --- | --- | --- |
| AEO | Whether a question-form H2–H4 in the main content is immediately followed by content | Whether the adjacent content answers the question, is accurate, or appears in search |
| AIO | Whether a blockquote has an attribution marker | Whether a source is trustworthy or an answer engine cited the page |
| Google rank tracking | Organic result URLs and positions, related questions and searches, and market/device context from the existing SerpApi integration | Google AI Overview citations or featured snippet ownership; the parser does not currently retain those fields |

## Verification criteria for expanded coverage

- Use separate labels for on-page observations and external answer observations. Missing provider, failed request, feature not returned, and returned feature with no matching citation are different states.
- Show the affected page, evidence, and a practical repair step. Keep actionable findings in Fix prompt; do not make a customer copy separate briefs.
- Preserve the existing report layout and keep AEO and AIO separate. Verify Arabic and English, keyboard navigation, narrow and wide layouts, and reports with no new observations.
- For external observations, cite the actual result surface, query, time, and market/device when available. Organic position is not a proxy for a citation.

Reference: [Google Search Central — AI features and your website](https://developers.google.com/search/docs/appearance/ai-features). No special AI markup is required for Google’s AI search features, and technical eligibility is not a guarantee of appearance.
