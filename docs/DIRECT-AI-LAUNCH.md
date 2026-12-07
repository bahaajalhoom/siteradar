# Direct AI visibility: release checklist

The visitor runs the scan from SiteRadar and never needs a vendor account, API key, extension or manual import. A configured SiteRadar backend runs the selected API searches. The existing optional SerpApi path remains unchanged.

## Before a live pilot

1. Use a staging environment or a verified persistent volume for the API and worker. Do not redeploy the existing ephemeral database while it contains real accounts or audit history.
2. Set a restricted project API key per approved provider in the server's secret store. Do not put keys in browser builds, chat, or Git. Set the exact supported model; leave the pilot disabled until configuration and usage terms are checked.
3. Set an operator-approved spend ceiling and `SITERADAR_PLATFORM_AI_DAILY_CAP`. Each configured source uses up to one request per user per UTC day and per audit; attempts are reserved before the call. Provider-side billing units can differ from request counts. No retries or background charges.
4. Run one authorized canary against a public domain, with a public topic. Confirm the model/API label, named-domain distinction, query timestamp and clickable cited links in the same report. A failing or capped provider must say it was not measured.
5. Enable the user-facing setting only after the approved canary. Turn off the pilot with `SITERADAR_PLATFORM_AI_ENABLED=false` if needed; this does not disable SerpApi.

A cited source is not necessarily a competing business. Search competitors still come from recorded organic results. An API response is not the consumer app's result, and the direct AI pilot does not measure exact Google organic rankings. Do not activate Google Search Grounding for Gemini visibility monitoring under its current terms.

The public display is also independently gated at frontend build time by `NEXT_PUBLIC_SITERADAR_AI_VISIBILITY=true`. Leave it false until the canary passes. When false, the old tracker URL is not indexed and does not render the tracker. Page-readiness scores and saved data remain intact.
