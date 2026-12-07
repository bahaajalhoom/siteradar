"use client";

import { useEffect, useState } from "react";
import type { Audit } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { UiText, useUiLanguage } from "./ui-language";
import { ProjectUptime } from "./project-uptime";

type Schedule = { days: number; nextAt: string | null };

const labels = {
  missing: "Page became unavailable",
  noindex: "Page now declares noindex",
  title: "Page title changed",
  description: "Meta description changed",
  rank: "Keyword position dropped",
  "rank-missing": "Keyword fell outside the observed results",
} as const;

export function MonitoringChanges({ audit }: { audit: Audit }) {
  if (!audit.monitoringChanges) return null;
  return (
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="Changes since the previous audit" /></h2>
          <p><UiText text="Only changes supported by the two collected reports are shown." /></p>
        </div>
      </div>
      {audit.monitoringChanges.length ? (
        <div className="table-scroll">
          <table>
            <thead><tr><th><UiText text="Change" /></th><th><UiText text="Page or keyword" /></th><th><UiText text="Previous" /></th><th><UiText text="Current" /></th></tr></thead>
            <tbody>{audit.monitoringChanges.map((change, index) => (
              <tr key={`${change.kind}-${change.subject}-${index}`}>
                <td><UiText text={labels[change.kind]} /></td>
                <td><bdi>{change.subject}</bdi></td>
                <td><bdi>{change.before || "—"}</bdi></td>
                <td>{change.kind === "rank-missing"
                  ? <><UiText text="Results checked" /> {change.after}</>
                  : <bdi>{change.after || "—"}</bdi>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p><UiText text="No monitored changes were observed in this comparison." /></p>}
    </section>
  );
}

export function ProjectMonitoring({ projectId }: { projectId: string }) {
  const { t, language } = useUiLanguage();
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/monitoring`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch(endpoint, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const { data } = await response.json() as { data: Schedule };
        if (!controller.signal.aborted) setSchedule(data);
      } catch {
        if (!controller.signal.aborted) setError("Monitoring settings could not be loaded.");
      }
    }
    void load();
    return () => controller.abort();
  }, [endpoint]);

  async function save(days: number) {
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      if (!response.ok) throw new Error();
      const { data } = await response.json() as { data: Schedule };
      setSchedule(data);
    } catch {
      setError("Monitoring settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="Automatic monitoring" /></h2>
          <p><UiText text="Run the saved audit on a schedule and detect changes in pages and rankings." /></p>
        </div>
      </div>
      <div className="filters">
        <label>
          <UiText text="Scan frequency" />{" "}
          <select value={schedule?.days ?? 0} disabled={!schedule || busy} onChange={event => void save(Number(event.target.value))}>
            <option value={0}>{t("Off")}</option>
            <option value={1}>{t("Every day")}</option>
            <option value={7}>{t("Every 7 days")}</option>
            <option value={30}>{t("Every 30 days")}</option>
          </select>
        </label>
        {schedule?.nextAt && <span><UiText text="Next scheduled audit" /> · {new Date(schedule.nextAt).toLocaleString(language)}</span>}
      </div>
      <p className="muted"><UiText text="Scheduled keyword checks use your connected SerpApi key and provider credits." /></p>
      {error && <p role="alert">{t(error)}</p>}
    </section>
    <ProjectUptime key={projectId} projectId={projectId} />
    </>
  );
}
