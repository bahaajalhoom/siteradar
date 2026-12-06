"use client";
import {useState} from "react";
import {evaluateTopicCoverage} from "@/lib/topic-coverage";

export function TopicCoverage(){
  const [input,setInput]=useState("");
  const [report,setReport]=useState<ReturnType<typeof evaluateTopicCoverage>|null>(null);
  return <section className="panel report-panel" style={{minWidth:0,overflowWrap:"anywhere"}}>
    <form onSubmit={e=>{e.preventDefault();setReport(evaluateTopicCoverage(input));}}>
      <p>One line per topic: <code>cluster | topic | covered / partial / not-covered | optional source URL</code>.</p>
      <p>Covered topics need a linked source. This checks the inventory you supply, not your site's authority or search ranking. No URLs are fetched.</p>
      <label style={{display:"grid"}}>Topic inventory <textarea value={input} rows={9} required maxLength={120000} onChange={e=>{setInput(e.target.value);setReport(null);}}/></label>
      <button className="btn">Analyze topic coverage</button>
    </form>
    {report&&<section>
      <h2>Coverage by cluster</h2>
      <p role="status">{report.groups.length} clusters. {report.skipped} invalid lines, {report.duplicates} duplicates.{report.truncated&&" Only the first 500 non-empty lines were evaluated."}</p>
      {report.groups.map(g=><details key={g.name}><summary><bdi>{g.name}</bdi> · {g.covered} covered · {g.partial} partial · {g.missing} not covered</summary>
        <ul>{g.topics.map((t,i)=><li key={i}><bdi>{t.label}</bdi> · {t.state}{t.evidence&&<> · <a href={t.evidence} target="_blank" rel="noopener noreferrer"><bdi>{t.evidence}</bdi></a></>}</li>)}</ul></details>)}
    </section>}
  </section>;
}
