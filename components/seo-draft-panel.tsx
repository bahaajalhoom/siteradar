"use client";

import { useEffect, useState } from "react";
import type { Audit } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { UiText, useUiLanguage } from "./ui-language";

type Draft = { sourceQuote: string; title: string; description: string; improvement: string };

export function SeoDraftPanel({ audit }: { audit: Audit }) {
  return <PageDraft key={audit.id} audit={audit} />;
}

function PageDraft({ audit }: { audit: Audit }) {
  const { t, language } = useUiLanguage();
  const pages = audit.pages.filter(page => page.id && (page.title || page.description || page.h1.length));
  const [id, setId] = useState("");
  const [outputLanguage, setOutputLanguage] = useState<"ar" | "en">(language);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/pro/seo-draft", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const data = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setEnabled(data?.data?.enabled === true);
      })
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);

  const pageId = id || pages[0]?.id;
  async function generate() {
    setPending(true);
    setDraft(null);
    setMessage("");
    try {
      const response = await apiFetch("/api/pro/seo-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditId: audit.id, pageId, language: outputLanguage }),
      });
      if (response.status === 429) throw new Error("Draft limit reached. Try again in a few minutes.");
      if (!response.ok) throw new Error("A grounded draft could not be generated. Try again.");
      const { data } = await response.json() as { data: Draft };
      setDraft(data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A grounded draft could not be generated. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (!pages.length || audit.status !== "completed") return null;
  return (
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="AI metadata drafts" /></h2>
          <p><UiText text="Generate a title, meta description and improvement suggestion from the saved page evidence." /></p>
        </div>
      </div>
      <a className="text-link" href="/docs/wordpress-repairs/"><UiText text="Apply a draft in WordPress" /></a>
      {enabled === false ? <p className="muted"><UiText text="AI drafts are unavailable until the workspace model is configured." /></p> : (
        <div className="filters">
          <label>
            <UiText text="Page" />{" "}
            <select value={pageId} disabled={pending} onChange={event => { setId(event.target.value); setDraft(null); }}>
              {pages.map(page => <option key={page.id} value={page.id}>{page.url}</option>)}
            </select>
          </label>
          <label>
            <UiText text="Draft language" />{" "}
            <select value={outputLanguage} disabled={pending} onChange={event => {
              setOutputLanguage(event.target.value === "ar" ? "ar" : "en");
              setDraft(null);
            }}>
              <option value="ar">{t("Arabic")}</option>
              <option value="en">{t("English")}</option>
            </select>
          </label>
          <button className="btn primary" type="button" disabled={enabled !== true || pending} onClick={() => void generate()}>
            <UiText text={pending ? "Generating draft…" : "Generate draft"} />
          </button>
        </div>
      )}
      {message && <p role="alert">{t(message)}</p>}
      {draft && (
        <div aria-live="polite">
          <p className="muted"><UiText text="Review this AI draft before publishing changes." /></p>
          <dl className="resource-facts">
            <div><dt><UiText text="Title" /></dt><dd><bdi>{draft.title}</bdi></dd></div>
            <div><dt><UiText text="Meta description" /></dt><dd><bdi>{draft.description}</bdi></dd></div>
            <div><dt><UiText text="Suggested improvement" /></dt><dd><bdi>{draft.improvement}</bdi></dd></div>
            <div><dt><UiText text="Source quote" /></dt><dd><bdi>{draft.sourceQuote}</bdi></dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
