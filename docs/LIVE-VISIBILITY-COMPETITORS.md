# Live visibility and competitors in Audit v2

- In **Scan settings**, enter the public search phrases you want to measure, connect your personal SerpApi key under **Integrations**, and opt in to **Check Google AI Mode with this audit**. The option is only shown when the backend supports it. Up to two explicitly chosen phrases are sent to SerpApi, consuming up to two credits per manual audit. Do not enter confidential search phrases.
- **Observed AI visibility** distinguishes Google AI Overview, Google AI Mode, and browser-saved answers. A provider failure or missing citation data is not evidence that a site is absent. This check measures citations for the sampled queries, not a global ranking or brand sentiment.
- **Competitors** distinguishes organic domains seen for the same recorded queries from domains cited by an AI answer. Sources can be publications or directories, so a citation alone does not establish that a domain competes as a business.
- **MCP** can read the recorded audit evidence; browser-only captures are not sent to the server or MCP. A remote audit that would use Google AI Mode credits requires confirmation of that spend.
- No automatic checks of consumer ChatGPT, Claude, Gemini, Grok or Perplexity are enabled by this adjustment.
