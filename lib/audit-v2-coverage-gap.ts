import type { AuditV2Category, AuditV2Report } from "./audit-v2";

type Pair = readonly [string,string];
type Diagnosis = {reason:Pair; next:Pair};
const messages = {
  crawl:{
    reason:["No usable HTML pages were saved for scoring. This report does not establish why.", "ما انحفظ HTML صالح للتقييم، والتقرير ما بيثبت السبب."],
    next:["Check the crawl evidence for the exact URL: HTTP response, redirects, access restrictions and skipped reasons. If a page needs JavaScript, compare served and rendered HTML. Fix only a verified access issue, then rescan the same URL.", "راجع رد HTTP والتحويلات وقيود الوصول وأسباب التخطي للرابط نفسه. إذا الصفحة تحتاج JavaScript، قارن HTML قبل التصيير وبعده. أصلح عائق الوصول إذا ثبت، وأعد فحص الرابط."],
  },
  geo:{
    reason:["The report has no scored GEO evidence. Saved informational checks do not establish entity clarity.", "ما في أدلة GEO قابلة للتقييم. الفحوص المعلوماتية ما بتثبت وضوح هوية الموقع أو موضوع الصفحة."],
    next:["Inspect the rendered main content for a clear entity name and purpose. Compare that with any JSON-LD already present. If the HTML is complete, review entity clarity manually or run the optional semantic review; add or change markup only if it matches visible content.", "راجع اسم الكيان وغرضه بالنص الأساسي الظاهر وقارنه مع JSON-LD الموجود. إذا الـHTML كامل، راجع وضوح الكيان يدويًا أو شغّل المراجعة الدلالية الاختيارية. لا تضيف ترميز إلا إذا بطابق النص الظاهر."],
  },
  aioNone:{
    reason:["The saved HTML checks found no explicit citation markup in the reviewed sample. That is not a read failure.", "الفحوص المحفوظة ما لقت وسوم استشهاد واضحة بالعينة. هذا مش فشل بقراءة الصفحة."],
    next:["Check whether the page actually quotes or attributes a claim. If so, link the original source beside it in rendered HTML and verify the link. If no citations are appropriate, leave this unscored; do not invent sources.", "شوف إذا الصفحة فيها اقتباس أو ادعاء منسوب لمصدر. إذا فيها، حط رابط المصدر الأصلي بجانبه بالـHTML الظاهر وتحقق منه. إذا ما في داعي للاستشهاد، خليه غير مقاس وما تخترع مصادر."],
  },
  aio:{
    reason:["The saved checks do not establish citation quality. This report does not show that the site failed to load.", "الفحوص المحفوظة ما بتكفي لتقييم جودة الاستشهاد. التقرير ما بيثبت إن الموقع فشل بالتحميل."],
    next:["Find actual quotations or attributed claims in rendered HTML. If a source is present, verify that its URL opens and that it supports the claim. If there are no relevant citations, leave the check unscored. Do not add fabricated citations.", "حدّد الاقتباسات أو الادعاءات المنسوبة بالنص الظاهر. إذا في مصدر، تحقّق إن رابطه بيفتح وإنه بدعم الادعاء. إذا ما في استشهاد مناسب، خليه غير مقاس بدون إضافة مصادر مختلقة."],
  },
  aeo:{
    reason:["No scored answer evidence was saved for this category.", "ما انحفظ دليل إجابات قابل للتقييم لهاي الفئة."],
    next:["Check for a real user question with a direct answer in the rendered page. If the answer appears only on interaction, verify rendering and whether the saved HTML includes it. Do not add artificial FAQ content.", "راجع إذا في سؤال حقيقي وإجابة مباشرة ظاهرة بالصفحة. إذا الإجابة ما بتظهر إلا بالتفاعل، تأكد من التصيير ومن وجودها بالـHTML المحفوظ. ما تضيف أسئلة شكلية."],
  },
  performance:{
    reason:["No completed Lighthouse measurement was saved.", "ما انحفظ قياس Lighthouse مكتمل."],
    next:["Check the run's measurement message and retry one page with the same device. Confirm a browser run completed before attributing the missing score to page speed.", "راجع رسالة القياس وأعد فحص صفحة واحدة بالجهاز نفسه. تأكد إن قياس المتصفح اكتمل قبل ما تربط غياب الدرجة بسرعة الصفحة."],
  },
  generic:{
    reason:["The saved results do not contain enough scorable evidence. The precise cause is not recorded.", "النتائج المحفوظة ما فيها دليل كافي للتقييم. السبب الدقيق مش مسجّل."],
    next:["Inspect the saved unmeasured check and the page's HTTP response and rendered HTML. If access is fine, verify whether the signal actually applies before changing the page.", "راجع الفحص غير المقاس ورد HTTP والـHTML الظاهر للصفحة. إذا الوصول سليم، تأكد من انطباق الفحص قبل التعديل."],
  },
} satisfies Record<string,Diagnosis>;

export function auditV2MeasurementGap(report:AuditV2Report, category:AuditV2Category) {
  const entry=report.categories.find(row=>row.category===category);
  if(!entry || entry.score!==null) return null;
  const relevant=report.checks.filter(check=>check.category===category);
  const unknown=relevant.filter(check=>check.status==="unknown");
  const citations=unknown.find(check=>check.ruleId==="AIO-CITATION-CLAIM-MISMATCH")?.evidence??[];
  const missingCitations=citations.length>0 && citations.every(e=>e.observedValue==="No explicit HTML citation signals were found for source review")
    && !relevant.some(check=>check.ruleId==="AIO-CITATION-MISSING-SOURCE" && ["observed","passed","needs_review"].includes(check.status));
  const kind=report.scoringInputs?.sampleUrls?.length===0 || report.crawl.analyzed===0 ? "crawl"
    : category==="geo" ? "geo" : category==="aio" ? missingCitations?"aioNone":"aio"
    : category==="aeo" ? "aeo" : category==="performance" && !report.performance?.measured ? "performance" : "generic";
  const semanticUnavailable=!report.semantic && ["content","aeo","geo","aio"].includes(category) &&
    unknown.some(check=>/SEMANTIC-REVIEW$/.test(check.ruleId) || ["GEO-READINESS-REVIEW","AIO-CITATION-CLAIM-MISMATCH","AEO-ANSWER-QUALITY","CONTENT-QUALITY-REVIEW"].includes(check.ruleId));
  return {category,kind,...messages[kind],unknown,semanticUnavailable};
}

export function auditV2MeasurementGaps(report:AuditV2Report) {
  return report.categories.flatMap(entry=>{
    const gap=auditV2MeasurementGap(report,entry.category);
    return gap?[gap]:[];
  });
}
