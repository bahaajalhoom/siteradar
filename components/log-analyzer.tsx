"use client";

import { useState } from "react";
import { analyzeCrawlerLogs } from "@/lib/log-analyzer";
import { useUiLanguage } from "@/components/ui-language";

const limit = 4 * 1024 * 1024;
export function LogAnalyzer() {
  const { language } = useUiLanguage();
  const ar = language === "ar";
  const t = (en:string,arabic:string)=>ar?arabic:en;
  const [result,setResult]=useState<ReturnType<typeof analyzeCrawlerLogs>|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  return (
    <section className="panel report-panel" dir={ar?"rtl":"ltr"} style={{minWidth:0,overflowWrap:"anywhere"}}>
      <h2>{t("Select your access log","اختَر ملف سجل الوصول")}</h2>
      <p>{t("Apache or Nginx Combined format, including a User-Agent column. Up to 4 MiB and 50,000 non-empty lines. The file is read in this tab only; not uploaded or stored.","صيغة Combined من Apache أو Nginx مع حقل User-Agent. الحد ٤ ميغابايت و٥٠ ألف سطر. الملف ينقرأ هون بدون رفع أو حفظ.")}</p>
      <label>{t("Log file","ملف السجل")}{" "}
        <input type="file" accept=".log,.txt,text/plain" disabled={busy} onChange={async event=>{
          const file=event.currentTarget.files?.[0];
          event.currentTarget.value="";
          if(!file)return;
          setResult(null);setError("");
          if(file.size>limit){setError(t("Choose a log smaller than 4 MiB.","اختَر ملفًا أصغر من ٤ ميغابايت."));return;}
          setBusy(true);
          try {setResult(analyzeCrawlerLogs(await file.text()));}
          catch {setError(t("The file could not be read.","تعذّر قراءة الملف."));}
          finally {setBusy(false);}
        }} />
      </label>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">{t("Reading the log…","بقرأ السجل…")}</p>}
      {result && <>
        <p role="status">{t("Parsed lines","سطور مفهومة")}: {result.parsed} / {result.processed} · {t("Skipped","متخطّاة")}: {result.skipped}
          {result.truncated && <> · {t("Limited to the first 50,000 rows","تمت قراءة أول ٥٠ ألف سطر")}</>}</p>
        {result.earliest && <p><bdi>{result.earliest} – {result.latest}</bdi></p>}
        <p className="muted">{t("Crawler names are inferred from self-reported User-Agent strings, not verified identities. Counts describe this file, not indexing.","الأسماء من حقل User-Agent ومش هوية موثّقة. الأعداد تخص الملف، وما بتثبت الفهرسة.")}</p>
        {result.crawlers.length===0?<p>{t("No recognized crawler User-Agents in the parsed rows.","ما ظهر أي زاحف معروف بالسطور المقروءة.")}</p>:<div className="table-scroll"><table>
          <caption>{t("Crawler requests","طلبات الزواحف")}</caption>
          <thead><tr><th>{t("User-Agent","اسم الزاحف")}</th><th>{t("Requests","الطلبات")}</th><th>{t("Redirects","إعادة التوجيه")}</th><th>4xx</th><th>5xx</th></tr></thead>
          <tbody>{result.crawlers.map(c=><tr key={c.name}><th scope="row"><bdi>{c.name}</bdi></th><td>{c.requests}</td><td>{c.redirects}</td><td>{c.clientErrors}</td><td>{c.serverErrors}</td></tr>)}</tbody>
        </table></div>}
        {result.errorPaths.length>0 && <div className="table-scroll"><table>
          <caption>{t("Most affected paths (up to 30)","أكثر الصفحات تأثرًا (حتى ٣٠)")}</caption>
          <thead><tr><th>{t("Path","المسار")}</th><th>4xx</th><th>5xx</th></tr></thead>
          <tbody>{result.errorPaths.map(c=><tr key={c.path}><td><bdi>{c.path}</bdi></td><td>{c.clientErrors}</td><td>{c.serverErrors}</td></tr>)}</tbody>
        </table></div>}
        <button className="btn" type="button" onClick={()=>setResult(null)}>{t("Clear results","مسح النتائج")}</button>
      </>}
    </section>
  );
}
