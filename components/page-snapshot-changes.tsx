import type { ReturnPageComparison } from "@/lib/page-snapshot-comparison";

type L = (copy:readonly [string,string])=>string;
const kind = {
  status:["HTTP status","حالة HTTP"],indexability:["Indexability signal","إشارة قابلية الفهرسة"],
  canonical:["Canonical","الرابط الأساسي"],title:["Page title","عنوان الصفحة"],description:["Meta description","وصف الصفحة"],
  h1:["H1 headings","عناوين H1"],schema:["Detected schema types","أنواع البيانات المنظّمة المرصودة"],
} as const;
export function PageSnapshotChanges({comparison,l,number,date}:{
  comparison:ReturnPageComparison;l:L;number:Intl.NumberFormat;date:Intl.DateTimeFormat;
}) {
  const showValue=(value:string|number|boolean)=>typeof value==="boolean" ? (value?l(["Indexable","قابلة للفهرسة"]):l(["Not indexable","غير قابلة للفهرسة"]))
    : String(value).slice(0,320) || l(["Empty","فارغ"]);
  return <details className="panel report-panel">
    <summary>{l(["Compare page snapshots","قارن لقطات الصفحات"])}</summary>
    {!comparison ? <p className="muted">{l(["No earlier completed scan matches this project, start URL, market, language and device.","ما في فحص سابق مكتمل يطابق نفس المشروع ورابط البداية والسوق واللغة والجهاز."])}</p>
      : <>
        <p className="muted">{l(["Saved crawl observations","قياسات الزحف المحفوظة"])} · <time dateTime={comparison.previousAt}>{date.format(new Date(comparison.previousAt))}</time> → <time dateTime={comparison.currentAt}>{date.format(new Date(comparison.currentAt))} <bdi>UTC</bdi></time></p>
        <p>{number.format(comparison.measured)} {l(["matching URLs with HTTP results","روابط متطابقة فيها نتيجة HTTP"])} · {number.format(comparison.statusOnly)} {l(["compared for HTTP status only","انقارنت بحالة HTTP بس"])}</p>
        <p className="muted">{l(["Present in only one snapshot:","موجودة بلقطة واحدة بس:"])} <bdi>{number.format(comparison.previousOnly)}</bdi> {l(["earlier","سابقًا"])} / <bdi>{number.format(comparison.newOnly)}</bdi> {l(["current","حاليًا"])}. {l(["A URL missing from a scan is not assumed deleted or fixed.","غياب الرابط من الفحص ما بيعني إنه انحذف أو انصلح."])}</p>
        {comparison.changes.length ? <ul className="audit-evidence-grid">
          {comparison.changes.slice(0,24).map(row=><li className="audit-evidence-stat wrap-anywhere" key={row.kind+row.url}>
            <strong>{l(kind[row.kind])}</strong> · <bdi>{row.url}</bdi>
            <p><span>{l(["Before:","قبل:"])} </span><bdi>{showValue(row.before)}</bdi></p>
            <p><span>{l(["After:","بعد:"])} </span><bdi>{showValue(row.after)}</bdi></p>
          </li>)}</ul> : <p>{l(["No changes in the compared fields.","ما ظهر تغيير في الحقول اللي قارناها."])}</p>}
        {comparison.changes.length>24 && <p>{l(["Showing the first 24 changes out of","نعرض أول 24 تغيير من أصل"])} <bdi>{number.format(comparison.changes.length)}</bdi>.</p>}
      </>}
  </details>;
}
