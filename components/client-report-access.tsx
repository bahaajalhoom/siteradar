"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { UiText, useUiLanguage } from "./ui-language";

type Key = { id: string; label: string; expiresAt: string };
type Report = {
  name: string;
  origin: string;
  reports: { completedAt: string; score: number | null; pages: number; findings: number; scheduled: boolean; auditVersion?: "2" | "legacy"; scoreState?: "measured" | "provisional" | "insufficient" | null }[];
};

export function ClientReportAccess({ projectId }: { projectId: string }) {
  const { t, language } = useUiLanguage();
  const [open, setOpen] = useState(false);
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [newKey, setNewKey] = useState("");
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/report-keys`;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    apiFetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json() as { data: Key[] };
        if (!controller.signal.aborted) setKeys(data);
      })
      .catch(() => { if (!controller.signal.aborted) setMessage("Could not load client report access."); });
    return () => controller.abort();
  }, [open, endpoint]);

  async function update(action: { label: string } | { revoke: string }) {
    setPending(true);
    setMessage("");
    setNewKey("");
    try {
      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      if (response.status === 409) throw new Error("Revoke an active key before creating another.");
      if (!response.ok) throw new Error("Could not update client report access.");
      const { data } = await response.json() as { data: { keys: Key[]; key?: string } };
      setKeys(data.keys);
      if (data.key) {
        setNewKey(data.key);
        setLabel("");
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not update client report access.");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="panel report-panel" onToggle={event => {
      setOpen(event.currentTarget.open);
      if (!event.currentTarget.open) setNewKey("");
    }}>
      <summary><UiText text="Client report access" /></summary>
      {open && <>
        <p className="muted"><UiText text="A report key gives the holder read-only access to this project’s recent audit summaries for 30 days." /></p>
        <Link className="text-link" href="/client-report/" target="_blank" rel="noopener"><UiText text="Open client report page" /></Link>
        <Link className="text-link" href="/mcp/" target="_blank" rel="noopener">SiteRadar MCP</Link>
        <form className="filters" onSubmit={event => { event.preventDefault(); void update({ label: label.trim() }); }}>
          <label><UiText text="Client label" />{" "}
            <input value={label} required maxLength={80} onChange={event => setLabel(event.target.value)} />
          </label>
          <button className="btn" disabled={pending || keys === null || !label.trim()}><UiText text="Create report key" /></button>
        </form>
        {newKey && <p><UiText text="Copy this key before closing the panel." /> <code dir="ltr">{newKey}</code></p>}
        {keys?.length ? <ul>{keys.map(key => (
          <li key={key.id}>
            <bdi>{key.label}</bdi> · {new Date(key.expiresAt).toLocaleDateString(language)}{" "}
            <button type="button" className="text-link" disabled={pending} onClick={() => void update({ revoke: key.id })}><UiText text="Revoke" /></button>
          </li>
        ))}</ul> : null}
        {message && <p role="alert">{t(message)}</p>}
      </>}
    </details>
  );
}

export function ClientReportReader() {
  const { t, language } = useUiLanguage();
  const [key, setKey] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function open(event: FormEvent) {
    event.preventDefault();
    setReport(null);
    setError(false);
    setLoading(true);
    try {
      const response = await apiFetch("/api/pro/client-report", {
        headers: { Authorization: `Bearer ${key.trim()}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const { data } = await response.json() as { data: Report };
      setReport(data);
    } catch {
      setError(true);
    } finally {
      setKey("");
      setLoading(false);
    }
  }

  return (
    <section className="panel report-panel">
      <div className="section-heading"><h1 className="client-report-title"><UiText text="Open a client report" /></h1></div>
      <form className="filters" onSubmit={open}>
        <label><UiText text="Report key" />{" "}
          <input type="password" value={key} required maxLength={64} autoComplete="off" onChange={event => setKey(event.target.value)} />
        </label>
        <button className="btn" disabled={loading || !key.trim()}><UiText text="Open report" /></button>
      </form>
      {error && <p role="alert">{t("This report key is invalid, expired, or revoked.")}</p>}
      {report && <>
        <h2><bdi>{report.name}</bdi></h2>
        <p><bdi>{report.origin}</bdi></p>
        <div className="table-scroll"><table>
          <thead><tr><th><UiText text="Completed" /></th><th><UiText text="Score" /></th><th><UiText text="Pages" /></th><th><UiText text="Findings" /></th></tr></thead>
          <tbody>{report.reports.map((item, index) => (
            <tr key={`${item.completedAt}-${index}`}>
              <td>{new Date(item.completedAt).toLocaleString(language)}</td>
              <td>{item.score ?? "—"}
                {item.scoreState === "insufficient" && <small className="table-sub"><UiText text="Not enough data" /></small>}
                {item.scoreState === "provisional" && <small className="table-sub"><UiText text="Provisional score" /></small>}
                {item.auditVersion === "legacy" && <small className="table-sub"><UiText text="Earlier audit method" /></small>}
              </td><td>{item.pages}</td><td>{item.findings}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!report.reports.length && <p><UiText text="No completed reports are available yet." /></p>}
      </>}
    </section>
  );
}
