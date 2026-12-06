"use client";
import {useState,type FormEvent} from "react";
import {compareTopicInventories} from "@/lib/content-gap";

const initial=[{name:"",inventory:""},{name:"",inventory:""},{name:"",inventory:""}];
export function ContentGap(){
  const [own,setOwn]=useState("");
  const [comparisons,setComparisons]=useState(initial);
  const [result,setResult]=useState<ReturnType<typeof compareTopicInventories>|null>(null);
  const [message,setMessage]=useState("");
  function compare(event:FormEvent){
    event.preventDefault();
    const populated=comparisons.filter(item=>item.inventory.trim());
    if(!own.trim()||!populated.length){
      setResult(null);setMessage("Add your topic list and at least one competitor list.");return;
    }
    setResult(compareTopicInventories(own,populated));setMessage("");
  }
  return <section className="panel report-panel" style={{minWidth:0,overflowWrap:"anywhere"}}>
    <form onSubmit={compare}>
      <p>One topic per line. Add an optional source link using <code>topic | https://example.com/page</code>. Comparison is local and uses normalized topic labels, not a crawl or semantic audit.</p>
      <label style={{display:"grid"}}>Your covered topics<textarea rows={6} value={own} maxLength={120000} onChange={e=>{setOwn(e.target.value);setResult(null);}} /></label>
      {comparisons.map((item,index)=><details key={index} open={index===0?true:undefined}>
        <summary>Competitor {index+1}</summary>
        <label style={{display:"grid"}}>Name<input value={item.name} maxLength={100} onChange={e=>{setComparisons(rows=>rows.map((r,i)=>i===index?{...r,name:e.target.value}:r));setResult(null);}}/></label>
        <label style={{display:"grid"}}>Topics<textarea rows={5} value={item.inventory} maxLength={120000} onChange={e=>{setComparisons(rows=>rows.map((r,i)=>i===index?{...r,inventory:e.target.value}:r));setResult(null);}}/></label>
      </details>)}
      <button className="btn">Compare topic lists</button>
    </form>
    <p role="status">{message}</p>
    {result&&<>
      <h2>Topics to review</h2>
      <p>{result.gaps.length} topics missing from your supplied list. Not evidence that the site does not cover them.</p>
      {result.invalidLinks>0&&<p>{result.invalidLinks} invalid source links were omitted.</p>}
      {result.truncated&&<p>At most 500 lines per list were evaluated.</p>}
      {result.gaps.length>0&&<ul>{result.gaps.slice(0,100).map(item=><li key={item.label}><strong dir="auto">{item.label}</strong>
        <ul>{item.competitors.map((c,i)=><li key={i}><bdi>{c.name}</bdi> {c.urls.map(url=><a style={{display:"block"}} key={url} href={url} target="_blank" rel="noopener noreferrer"><bdi>{url}</bdi></a>)}</li>)}</ul>
      </li>)}</ul>}
      {result.gaps.length>100&&<p>Showing the first 100 topics, ordered by the number of supplied competitor lists.</p>}
    </>}
  </section>;
}
