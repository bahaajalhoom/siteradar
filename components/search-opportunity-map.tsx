"use client";
import { useId, useMemo, useState } from "react";
import type { Audit } from "@/lib/types";
import { pairedSearchOpportunities, savedKeywordMap, type PairContext, type PairedRow } from "@/lib/search-opportunity-map";
import { useUiLanguage } from "./ui-language";

type Copy=readonly [string,string];
const states:Record<string,Copy>={
  not_measured:["Not measured","غير مقاسة"], failed:["Search request failed","تعذّر طلب البحث"],
  different_context:["Different query context","سياق بحث مختلف"], partial:["Partial result set","نتائج جزئية"],
  observed:["Observed","مرصودة"], not_returned:["No site page in this sample","ما ظهرت صفحة من الموقع في العينة"],
};
export function KeywordTargetMap({audit,history}:{audit:Audit;history:Audit[]}) {
  const {language}=useUiLanguage();
  const l=(s:Copy)=>s[language==="ar"?1:0];
  const id=useId();
  const fmt=new Intl.NumberFormat(language);
  const date=new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
  const [plans,setPlans]=useState<Record<string,string>>({});
  const [filter,setFilter]=useState("");
  const rows=useMemo(()=>savedKeywordMap(audit,history),[audit,history]);
  const visible=rows.filter(row=>row.keyword.toLowerCase().includes(filter.trim().toLowerCase()));
  const selected=rows.filter(row=>row.pages.some(page=>page.url===plans[row.keyword]));
  function save() {
    const data=selected.map(row=>({keyword:row.keyword,target:plans[row.keyword],provider:row.provider,market:row.market,
      language:audit.config.language,device:audit.config.device,observedAt:row.checkedAt,resultDepth:row.observedDepth}));
    const url=URL.createObjectURL(new Blob([JSON.stringify({auditId:audit.id,targets:data},null,2)+"\n"],{type:"application/json"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download="siteradar-keyword-targets.json";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return <section className="panel report-panel grid gap-3" aria-labelledby={id}>
    <div className="section-heading"><div><h2 id={id}>{l(["Keyword-to-page map","خريطة الكلمات والصفحات"])}</h2>
      <p>{l(["Match saved search observations to real URLs on this site. Choose an existing page to review before creating a new one.","اربط نتائج البحث المحفوظة بصفحات فعلية من نفس الموقع. راجع الصفحة الموجودة قبل اقتراح صفحة جديدة."])}</p></div></div>
    <p className="muted"><bdi>{audit.config.language} · {audit.config.device}</bdi> · {l(["No estimated search volume, and no absolute Google rank.","بدون تخمين حجم البحث أو ترتيب Google مطلق."])}</p>
    <label className="grid gap-1">{l(["Filter keywords","فلترة الكلمات"])}<input type="search" className="btn" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
    {!visible.length ? <p>{l(["No saved keyword matches. Add phrases in Scan settings and run a completed audit.","ما في كلمات محفوظة مطابقة. أضف كلمات من إعدادات الفحص واعمل فحص مكتمل."])}</p>
      : <div className="grid gap-2">{visible.map(row=><details className="rounded-md border border-[var(--border)] p-3" key={row.keyword}>
        <summary className="wrap-anywhere"><bdi>{row.keyword}</bdi> · {l(states[row.status]??states.not_measured)} · <bdi>{fmt.format(row.pages.length)}</bdi> {l(["site URLs","رابط من الموقع"])}</summary>
        <p className="muted">{row.checkedAt&&<><bdi>{row.provider??l(["Provider not recorded","المزوّد غير محفوظ"])} · {row.market}</bdi> · <time dateTime={row.checkedAt}>{date.format(new Date(row.checkedAt))} UTC</time> · </>}{fmt.format(row.observedDepth)} {l(["results saved","نتيجة محفوظة"])}</p>
        {row.pages.length>1 && <p>{l(["Several pages appeared for this query. Review intent; this alone does not prove cannibalization.","أكثر من صفحة ظهرت للكلمة. راجع النية، ظهورهم لحاله ما بيثبت التنافس الضار."])}</p>}
        {row.switches>0 && <p>{fmt.format(row.switches)} {l(["leading URL switches across comparable saved checks.","تبدّل للصفحة الأولى بين فحوص محفوظة قابلة للمقارنة."])}</p>}
        {row.pages.length>0 && <><ul className="grid gap-1">{row.pages.map(p=><li className="wrap-anywhere" key={p.url}><bdi>#{fmt.format(p.position)}</bdi> · <bdi>{p.url}</bdi></li>)}</ul>
          <label className="grid gap-1 min-w-0">{l(["Preferred page to review","الصفحة المفضّلة للمراجعة"])}
            <select className="btn min-w-0 max-w-full" value={plans[row.keyword]??""} onChange={e=>setPlans(v=>({...v,[row.keyword]:e.target.value}))}>
              <option value="">{l(["No target selected","ما اخترت صفحة"])}</option>
              {row.pages.map(p=><option key={p.url} value={p.url}>{p.url}</option>)}
            </select>
          </label></>}
      </details>)}</div>}
    {selected.length>0 && <div><button type="button" className="btn primary" onClick={save}>{l(["Download target map","نزّل خريطة الكلمات"])} ({fmt.format(selected.length)})</button></div>}
    <p><a className="text-link" href="/content-editor/">{l(["Plan a content update in the editor","خطّط لتحديث المحتوى بالمحرر"])}</a> <small className="muted">{l(["Copy the relevant details yourself; nothing is transferred.","انسخ التفاصيل اللازمة بنفسك؛ ما بننقل البيانات."])}</small></p>
    <p className="muted">{l(["Selections are drafts in this open report. Download a copy to keep them.","الاختيارات مسودة بالتقرير المفتوح. نزّل نسخة حتى تحتفظ فيها."])}</p>
  </section>;
}

export type PairedInput={context:PairContext;current:PairedRow[];previous:PairedRow[]};
export function SearchConsoleOpportunityMap({data}:{data:PairedInput}) {
  const {language}=useUiLanguage();
  const l=(s:Copy)=>s[language==="ar"?1:0];
  const id=useId();
  const fmt=new Intl.NumberFormat(language,{maximumFractionDigits:1});
  const [brand,setBrand]=useState("");
  const [segment,setSegment]=useState("all");
  const result=useMemo(()=>pairedSearchOpportunities(data.context,data.current,data.previous,brand.split(/[,،]/).slice(0,12)),[data,brand]);
  if(!result) return <p role="status">{l(["The property or date windows are not comparable.","الموقع أو الفترات غير قابلة للمقارنة."])}</p>;
  const queries=result.queries.filter(row=>segment==="all"||row.brand===segment);
  const refresh=result.refresh.filter(row=>segment==="all"||row.brand===segment);
  const signals={impressions:["Fewer impressions","ظهور أقل"],ctr:["Lower CTR","نسبة نقر أقل"],position:["Worse average position","تراجع متوسط الترتيب"]} as const;
  const {days,property,checkedAt,rowLimit}=data.context;
  return <section className="grid gap-3 rounded-md border border-[var(--border)] p-3" aria-labelledby={id}>
    <h3 id={id}>{l(["Search Console: query and page opportunities","فرص الكلمة والصفحة من Search Console"])}</h3>
    <p className="muted"><bdi>{property}</bdi> · <bdi>{days.previous.startDate} – {days.previous.endDate}</bdi> → <bdi>{days.current.startDate} – {days.current.endDate}</bdi> · {l(["Finalized Google web search, Pacific dates","بيانات Google النهائية، تواريخ المحيط الهادئ"])} · <time dateTime={checkedAt}><bdi>{checkedAt}</bdi></time></p>
    <p className="muted">{fmt.format(result.currentRows)} / {fmt.format(result.previousRows)} {l(["returned current / earlier pairs","أزواج حالية / سابقة"])} · {fmt.format(result.comparable)} {l(["matched across both windows","زوج قابل للمقارنة"])} · {fmt.format(result.excluded)} {l(["excluded rows","صفوف مستبعدة"])}. {l(["Top rows only, up to","أعلى الصفوف بس، حتى"])} {fmt.format(rowLimit)}. {l(["This is not full property coverage.","مش تغطية كاملة للموقع."])}</p>
    <div className="flex flex-wrap gap-3">
      <label className="grid gap-1 min-w-0">{l(["Brand terms, comma separated","كلمات العلامة، مفصولة بفاصلة"])}
        <input className="btn" value={brand} maxLength={250} onChange={e=>{setBrand(e.target.value);if(!e.target.value.trim())setSegment("all");}} />
      </label>
      <label className="grid gap-1">{l(["Query group","مجموعة الكلمات"])}
        <select className="btn" disabled={!brand.trim()} value={segment} onChange={e=>setSegment(e.target.value)}>
          <option value="all">{l(["All queries","كل الكلمات"])}</option><option value="matches">{l(["Matches brand terms","تطابق كلمات العلامة"])}</option><option value="no_match">{l(["No brand term match","ما طابقت كلمات العلامة"])}</option>
        </select>
      </label>
    </div>
    <p className="muted">{l(["Review overlap when at least two pages have 10 impressions and at least 20% of the leading page’s impressions. This is a review signal, not proof of a problem.","راجع التداخل إذا صفحتين على الأقل عندهم 10 مرات ظهور و20% على الأقل من ظهور الصفحة الأولى. هاي إشارة للمراجعة، مش إثبات مشكلة."])}</p>
    {queries.length===0 && <p>{l(["No matching query-page observations in the returned rows.","ما في نتائج كلمة وصفحة مطابقة في العينة."])}</p>}
    {queries.slice(0,20).map(row=><details className="rounded-md border border-[var(--border)] p-2" key={row.query}>
      <summary className="wrap-anywhere"><bdi>{row.query}</bdi> · {fmt.format(row.pages.length)} {l(["pages","صفحات"])} {row.overlap>0 && <strong>{l(["· Review overlap","· راجع التداخل"])}</strong>}</summary>
      <ul>{row.pages.slice(0,12).map(page=><li className="wrap-anywhere" key={page.url}><bdi>{page.url}</bdi> · <bdi>{fmt.format(page.current!.clicks)} / {fmt.format(page.current!.impressions)}</bdi> {l(["clicks / impressions","نقرات / ظهور"])}</li>)}</ul>
    </details>)}
    {queries.length>20 && <p className="muted">{l(["Showing 20 of","عرض 20 من"])} {fmt.format(queries.length)}.</p>}
    <h4>{l(["Refresh existing pages","راجع الصفحات الموجودة للتحديث"])}</h4>
    <p className="muted">{l(["Pairs that lost at least three clicks with data in both periods. The signals explain what changed, not what caused it.","الأزواج اللي خسرت 3 نقرات على الأقل وعندها بيانات بالفترتين. الإشارات بتوضح شو تغيّر، مش السبب."])}</p>
    {!refresh.length ? <p>{l(["No qualifying decline in the matched rows.","ما في تراجع مطابق ضمن الصفوف المقارنة."])}</p>:
      <ul className="grid gap-2">{refresh.slice(0,10).map(row=><li className="wrap-anywhere" key={JSON.stringify([row.query,row.url])}><bdi>{row.query}</bdi> · <bdi>{row.url}</bdi> · <bdi>{fmt.format(row.lost)}</bdi> {l(["clicks lost","نقرات مفقودة"])}{row.signals.length>0&&<> · {row.signals.map(signal=>l(signals[signal])).join(" / ")}</>}</li>)}</ul>}
  </section>;
}


export function LoadSearchConsoleOpportunities({load}:{load:()=>Promise<PairedInput>}) {
  const {language}=useUiLanguage();
  const l=(s:Copy)=>s[language==="ar"?1:0];
  const [result,setResult]=useState<PairedInput>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function read() {
    if(busy) return;
    setBusy(true);setError(false);setResult(undefined);
    try {setResult(await load());}
    catch {setError(true);}
    finally {setBusy(false);}
  }
  return <div className="grid gap-2">
    <div><button type="button" className="btn" disabled={busy} onClick={()=>void read()}>
      {busy?l(["Loading Search Console pairs…","جارٍ تحميل أزواج Search Console…"]):l(["Load query and page opportunities","حمّل فرص الكلمة والصفحة"])}
    </button></div>
    {error&&<p role="alert">{l(["Could not load paired rows. Check the selected property, reconnect if needed, then retry.","ما قدرنا نحمّل الصفوف. تأكّد من الموقع المختار، أعد الربط إذا لزم، وجرّب مرة ثانية."])}</p>}
    {result&&<SearchConsoleOpportunityMap data={result}/>}
  </div>;
}
