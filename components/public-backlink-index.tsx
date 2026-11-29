"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { UiText } from "@/components/ui-language";

type LinkObservation = {
  source: string;
  sourceHost: string;
  target: string;
  anchor: string;
  rel: string;
  firstSeen: string;
  lastSeen: string;
  lostAt: string | null;
};

type IndexReport = {
  summary: { active: number; referringDomains: number; lost: number };
  links: LinkObservation[];
};

export function PublicBacklinkIndex({ projectId }: { projectId: string }) {
  const [report, setReport] = useState<IndexReport>();
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch(`/api/projects/${encodeURIComponent(projectId)}/backlinks`, {
      signal: controller.signal,
      cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw new Error();
      const result = await response.json() as { data: IndexReport };
      if (!controller.signal.aborted) setReport(result.data);
    }).catch(() => { if (!controller.signal.aborted) setUnavailable(true); });
    return () => controller.abort();
  }, [projectId]);

  return (
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="SiteRadar backlink index" /></h2>
          <p><UiText text="Links observed in public pages from scans that opted in. Coverage depends on which sources were scanned again." /></p>
        </div>
      </div>
      {unavailable ? <p role="status"><UiText text="The backlink index is unavailable." /></p>
        : !report ? <p role="status"><UiText text="Loading backlink observations…" /></p>
        : (<>
          <p>
            {report.summary.active} <UiText text="Last observed links" /> ·{" "}
            {report.summary.referringDomains} <UiText text="Referring domains" /> ·{" "}
            {report.summary.lost} <UiText text="Links absent on a later scan" />
          </p>
          {report.links.length ? <div className="table-scroll">
            <table>
              <thead><tr>{["Source URL", "Target URL", "Anchor text", "Link attributes", "First seen", "Last seen", "Status"].map(label => <th scope="col" key={label}><UiText text={label} /></th>)}</tr></thead>
              <tbody>{report.links.map(link => (
                <tr key={link.source + "|" + link.target}>
                  <td className="wrap-anywhere"><bdi>{link.source}</bdi></td>
                  <td className="wrap-anywhere"><bdi>{link.target}</bdi></td>
                  <td className="wrap-anywhere"><bdi>{link.anchor || "—"}</bdi></td>
                  <td><bdi>{link.rel || "—"}</bdi></td>
                  <td><bdi>{link.firstSeen.slice(0, 10)}</bdi></td>
                  <td><bdi>{link.lastSeen.slice(0, 10)}</bdi></td>
                  <td><UiText text={link.lostAt ? "Absent on a later scan" : "Last observed"} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div> : <p><UiText text="No backlinks to this project have been observed in the index." /></p>}
        </>)}
    </section>
  );
}
