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
  archiveCompetitors?: Array<{ domain: string; observedLinks: number; referringHosts: number }>;
  archive?: {
    summary: { observedLinks: number; referringHosts: number; firstObservedAt: string | null; lastObservedAt: string | null };
    links: Array<{ source: string; target: string; anchor: string | null; firstObservedAt: string; lastObservedAt: string }>;
    history: Array<{ date: string; observedLinks: number }>;
  };
};

export function PublicBacklinkIndex({ projectId, competitors = "" }: { projectId: string; competitors?: string }) {
  const requestKey = JSON.stringify([projectId, competitors]);
  const [result, setResult] = useState<{key:string; data?:IndexReport; unavailable?:boolean}>();
  const [filter,setFilter] = useState({text:"", status:"all"});
  const visibleResult = result?.key === requestKey ? result : undefined;
  const report = visibleResult?.data;
  const unavailable = visibleResult?.unavailable;
  const query=filter.text.trim().toLowerCase();
  const filtered=report?.links.filter(link=>(filter.status==="all" || (filter.status==="missing" ? !!link.lostAt : !link.lostAt)) &&
    (!query || [link.source,link.target,link.anchor].some(value=>value.toLowerCase().includes(query)))) ?? [];

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(competitors ? { competitors } : {});
    apiFetch(`/api/projects/${encodeURIComponent(projectId)}/backlinks${params.size ? `?${params}` : ""}`, {
      signal: controller.signal,
      cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw new Error();
      const result = await response.json() as { data: IndexReport };
      if (!controller.signal.aborted) setResult({key:requestKey,data:result.data});
    }).catch(() => { if (!controller.signal.aborted) setResult({key:requestKey,unavailable:true}); });
    return () => controller.abort();
  }, [projectId, competitors, requestKey]);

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
          {report.links.length > 0 && <div className="filters">
            <label><UiText text="Search backlinks" /> <input type="search" value={filter.text} maxLength={256} onChange={e=>setFilter({...filter,text:e.target.value})} /></label>
            <label><UiText text="Status" /> <select value={filter.status} onChange={e=>setFilter({...filter,status:e.target.value})}>
              <option value="all"><UiText text="All" /></option>
              <option value="active"><UiText text="Last observed" /></option>
              <option value="missing"><UiText text="Absent on a later scan" /></option>
            </select></label>
            <span role="status"><bdi>{filtered.length} / {report.links.length}</bdi></span>
          </div>}
          {filtered.length ? <div className="table-scroll">
            <table>
              <thead><tr>{["Source URL", "Target URL", "Anchor text", "Link attributes", "First seen", "Last seen", "Status"].map(label => <th scope="col" key={label}><UiText text={label} /></th>)}</tr></thead>
              <tbody>{filtered.map(link => (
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
          </div> : <p><UiText text={report.links.length ? "No backlink observations match these filters." : "No backlinks to this project have been observed in the index."} /></p>}
          {report.archive && <ArchiveBacklinks archive={report.archive} />}
          {Boolean(report.archiveCompetitors?.length) && (
            <>
              <h3><UiText text="Archived backlink comparison" /></h3>
              <div className="table-scroll">
                <table>
                  <thead><tr>{["Domain", "Archived backlinks", "Referring hosts"].map(label => <th scope="col" key={label}><UiText text={label} /></th>)}</tr></thead>
                  <tbody>
                    {report.archive && <tr><th scope="row"><UiText text="Your project" /></th><td>{report.archive.summary.observedLinks || "—"}</td><td>{report.archive.summary.referringHosts || "—"}</td></tr>}
                    {report.archiveCompetitors?.map(row => <tr key={row.domain}><th scope="row"><bdi>{row.domain}</bdi></th><td>{row.observedLinks || "—"}</td><td>{row.referringHosts || "—"}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <p><UiText text="Coverage varies by domain. A dash means there are no imported captures." /></p>
            </>
          )}
        </>)}
    </section>
  );
}

function ArchiveBacklinks({ archive }: { archive: NonNullable<IndexReport["archive"]> }) {
  const { summary, links, history } = archive;

  return (
    <div className="section-heading">
      <div>
        <h3>Common Crawl</h3>
        <p><UiText text="Historical captures from imported Common Crawl files." /></p>
        {summary.observedLinks === 0 ? (
          <p><UiText text="There are no imported captures for this domain." /></p>
        ) : (
          <>
            <p>{summary.observedLinks} <UiText text="Archived backlinks" /> · {summary.referringHosts} <UiText text="Referring hosts" /></p>
            <p><bdi>{summary.firstObservedAt?.slice(0, 10)} → {summary.lastObservedAt?.slice(0, 10)}</bdi></p>
            <details>
              <summary><UiText text="Capture history" /></summary>
              <ul>{history.map(row => <li key={row.date}><bdi>{row.date}</bdi> · {row.observedLinks} <UiText text="Archived backlinks" /></li>)}</ul>
            </details>
            <div className="table-scroll">
              <table>
                <thead><tr>{["Source URL", "Target URL", "Anchor text", "First capture", "Latest capture"].map(label => <th scope="col" key={label}><UiText text={label} /></th>)}</tr></thead>
                <tbody>{links.map(link => (
                  <tr key={link.source + "|" + link.target}>
                    <td className="wrap-anywhere"><bdi>{link.source}</bdi></td>
                    <td className="wrap-anywhere"><bdi>{link.target}</bdi></td>
                    <td className="wrap-anywhere"><bdi>{link.anchor || "—"}</bdi></td>
                    <td><bdi>{link.firstObservedAt.slice(0, 10)}</bdi></td>
                    <td><bdi>{link.lastObservedAt.slice(0, 10)}</bdi></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
