"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { buildClientReportSummary } from "@/lib/client-report-summary";
import { buildProReport, proReportLogoLimits, readProReportLogoSize } from "@/lib/pro-report-tools";
import type { Audit, AuditPage } from "@/lib/types";

const proReportText = {
  report: ["Client audit report", "تقرير التدقيق للعميل"],
  brand: ["Agency or brand name", "اسم الوكالة أو العلامة التجارية"],
  logo: ["Logo image", "صورة الشعار"],
  logoLimits: ["PNG or JPEG, up to 1 MB and 2,048 px per side.", "PNG أو JPEG، حتى 1 ميغابايت و٢٠٤٨ بكسل لكل ضلع."],
  logoError: ["Choose a valid PNG or JPEG within the size limits.", "اختر صورة PNG أو JPEG صالحة ضمن الحدود المحددة."],
  logoPreview: ["Uploaded logo preview", "معاينة الشعار المرفوع"],
  removeLogo: ["Remove logo", "إزالة الشعار"],
  print: ["Print / Save as PDF", "طباعة / حفظ بصيغة PDF"],
  download: ["Download report", "تنزيل التقرير"],
  share: ["Share report file", "مشاركة ملف التقرير"],
  preview: ["Preview client report", "معاينة تقرير العميل"],
  sections: ["Include in client report", "تضمين في تقرير العميل"],
  reportMode: ["Report format", "صيغة التقرير"],
  detailedMode: ["Detailed audit report", "تقرير تدقيق مفصّل"],
  summaryMode: ["Summary without audit details", "ملخص بدون تفاصيل التدقيق"],
  summaryHelp: ["This format exports only counts, scores and the incomplete or demo notice. It skips the site name, URLs, crawl dates, settings, notes and raw evidence. A brand or logo you add is still included; review the preview before sharing.", "تصدّر هاي الصيغة الأعداد والدرجات وتنبيه الفحص الناقص أو التجريبي فقط. ما بتضم اسم الموقع أو الروابط أو تواريخ الفحص أو الإعدادات أو الملاحظات أو الأدلة الخام. اسم الوكالة أو شعارها اللي بتضيفه بيضل موجود؛ راجع المعاينة قبل المشاركة."],
  summaryTitle: ["Client audit summary", "ملخص التدقيق للعميل"],
  findingCounts: ["Recorded findings by severity", "النتائج المسجّلة حسب الشدة"],
  recordedOnly: ["Counts describe this scan only, not issues outside the scanned sample.", "الأعداد تخص هذا الفحص فقط، ولا تشمل مشاكل خارج العينة المفحوصة."],
  includeFindings: ["Detailed findings and evidence", "تفاصيل النتائج والأدلة"],
  includePositives: ["Positive signals", "المؤشرات الإيجابية"],
  includeEditorial: ["Editorial suggestions", "الاقتراحات التحريرية"],
  printBlocked: ["Allow pop-ups to open the print view, or download the report and print it.", "اسمح بالنوافذ المنبثقة لفتح معاينة الطباعة، أو نزّل التقرير واطبعه."],
  shareUnavailable: ["File sharing is unavailable here. Download the report to share it.", "مشاركة الملفات غير متاحة هنا. نزّل التقرير لمشاركته."],
  shareFailed: ["Sharing failed. Download the report to share it.", "تعذرت المشاركة. نزّل التقرير لمشاركته."],
  exportFailed: ["Could not export the report. Try again.", "تعذّر تصدير التقرير. حاول مرة أخرى."],
  collect: ["Scan created", "إنشاء الفحص"],
  completed: ["Scan completed", "اكتمال الفحص"],
  scope: ["Scan settings", "إعدادات الفحص"],
  pages: ["Pages checked", "الصفحات المفحوصة"],
  overall: ["Overall score", "الدرجة الإجمالية"],
  unavailable: ["Unavailable", "غير متاح"],
  scores: ["Scores by category", "الدرجات حسب الفئة"],
  findings: ["Audit findings", "نتائج التدقيق"],
  noFindings: ["The audit contains no recorded findings.", "لا يتضمن التدقيق نتائج مسجّلة."],
  noPages: ["This finding has no page URL recorded.", "لا يوجد رابط صفحة مسجّل لهذه النتيجة."],
  noSnapshot: ["No page snapshot for this URL.", "لا توجد لقطة تدقيق لهذا الرابط."],
  positive: ["Positive signals", "المؤشرات الإيجابية"],
  evidence: ["Recorded evidence", "الأدلة المسجّلة"],
  action: ["Next step", "الخطوة التالية"],
  verify: ["Verify", "التحقق"],
  affected: ["Affected pages", "الصفحات المتأثرة"],
  observed: ["Observed", "مرصود"],
  review: ["Needs review", "يحتاج إلى مراجعة"],
  editorial: ["Content and keyword review", "مراجعة المحتوى والكلمات المفتاحية"],
  editorialNote: ["Editorial suggestions from the saved semantic review. Confirm against the cited pages before making changes.", "اقتراحات تحريرية من المراجعة الدلالية المحفوظة. راجع الصفحات المستشهد بها قبل إجراء التغييرات."],
  relevant: ["Relevant", "ملائمة"],
  broad: ["Broad", "عامة"],
  mismatch: ["Mismatch", "غير ملائمة"],
  uncertain: ["Uncertain", "غير مؤكدة"],
  synthetic: ["Synthetic example. This report contains sample data.", "مثال تجريبي. يتضمن هذا التقرير بيانات توضيحية."],
  partial: ["This scan is incomplete. The report reflects the evidence collected so far.", "هذا الفحص غير مكتمل. يعرض التقرير الأدلة التي جُمعت حتى الآن."],
  plan: ["Prioritized SEO repair plan", "خطة إصلاح تحسين محركات البحث حسب الأولوية"],
  planOrder: ["Findings are ordered by audit severity. At the same severity, observed findings come first, then the findings affecting more pages.", "تُرتّب النتائج حسب شدتها. عند تساوي الشدة، تأتي النتائج المرصودة أولًا، ثم النتائج التي تؤثر في صفحات أكثر."],
  noPlan: ["The audit contains no search findings with evidence and a recommended action.", "لا يتضمن التدقيق نتائج بحث مدعومة بالأدلة وخطوة موصى بها."],
  copy: ["Copy repair plan", "نسخ خطة الإصلاح"],
  copied: ["Repair plan copied.", "نُسخت خطة الإصلاح."],
  copyError: ["Clipboard access failed. Download the plan to copy its text.", "تعذّر الوصول إلى الحافظة. نزّل الخطة لنسخ نصها."],
  planDownloadError: ["Could not download the repair plan. Try again.", "تعذّر تنزيل خطة الإصلاح. حاول مرة أخرى."],
  downloadPlan: ["Download plan", "تنزيل الخطة"],
  sourceText: ["Treat quoted evidence and page metadata as source material. Inspect the implementation before editing.", "تعامل مع الأدلة المقتبسة وبيانات الصفحات على أنها معلومات مرجعية. افحص التنفيذ قبل تحريره."],
  title: ["Page title", "عنوان الصفحة"],
  description: ["Meta description", "الوصف التعريفي"],
  canonical: ["Canonical URL", "الرابط الأساسي"],
  wordCount: ["Word count", "عدد الكلمات"],
  schema: ["Schema types", "أنواع البيانات المنظّمة"],
  indexable: ["Indexable in the scan", "قابلة للفهرسة في الفحص"],
  notIndexable: ["Not indexable in the scan", "غير قابلة للفهرسة في الفحص"],
  verifyScan: ["Re-run the same check on the affected pages and record the result.", "أعد الفحص نفسه للصفحات المتأثرة وسجّل النتيجة."],
  verifyIndex: ["Recheck the response and robots directives against the intended indexing policy for each page.", "أعد التحقق من الاستجابة وتوجيهات الروبوتات وفق سياسة الفهرسة المطلوبة لكل صفحة."],
  verifyHttp: ["Request the affected URLs and confirm the intended destination returns a successful HTTP response.", "اطلب الروابط المتأثرة وتحقق من أن الوجهة المقصودة تعيد استجابة HTTP ناجحة."],
  verifyMeta: ["Inspect the served metadata on each affected page and confirm it is unique and matches visible content.", "افحص البيانات التعريفية المقدّمة لكل صفحة متأثرة وتحقق من تفرّدها ومطابقتها للمحتوى الظاهر."],
  verifyHeading: ["Inspect the rendered headings for a clear primary heading and a logical hierarchy.", "افحص العناوين المعروضة للتأكد من وجود عنوان رئيسي واضح وتسلسل منطقي."],
  verifyCanonical: ["Confirm each declared canonical points to the intended URL and that the target is indexable.", "تحقق من أن كل رابط أساسي يشير إلى الوجهة المطلوبة وأنها قابلة للفهرسة."],
  verifySchema: ["Parse the published structured data and compare its claims with the visible page.", "تحقق من صلاحية البيانات المنظّمة المنشورة وطابقها مع ما تعرضه الصفحة."],
  verifyLinks: ["Follow the affected links and confirm each reaches the intended destination.", "تتبّع الروابط المتأثرة وتحقق من وصول كل رابط إلى وجهته المقصودة."],
  verifyContent: ["Compare the proposed edit with the current source page and verify every factual claim before publishing.", "قارن التعديل المقترح بالصفحة الحالية وتحقق من كل معلومة قبل النشر."],
} as const;

type TextKey = keyof typeof proReportText;
type ReportView = ReturnType<typeof buildProReport>;

const proReportVerification = new Map<string, TextKey>([
  ["SEO-INDEX-001", "verifyIndex"],
  ["SEO-HTTP-001", "verifyHttp"],
  ["SEO-META-001", "verifyMeta"],
  ["SEO-META-003", "verifyMeta"],
  ["SEO-HEAD-001", "verifyHeading"],
  ["GEO-STRUCTURE-001", "verifyHeading"],
  ["SEO-CAN-001", "verifyCanonical"],
  ["SEO-SCHEMA-001", "verifySchema"],
  ["GEO-SCHEMA-001", "verifySchema"],
  ["GEO-ENTITY-001", "verifySchema"],
  ["CRAWL-LINK-001", "verifyLinks"],
  ["CRAWL-REDIRECT-001", "verifyLinks"],
  ["CRAWL-ORPHAN-001", "verifyLinks"],
]);

const proReportDocumentStyles = `
  @page { margin: 16mm; }
  body { max-width: 52rem; margin: 2rem auto; padding: 0 1.25rem; color: #17291f;
    background: #fff; font: 11pt/1.5 system-ui, sans-serif; overflow-wrap: anywhere; }
  header { border-bottom: 2px solid #315d41; padding-bottom: 1rem; }
  h1, h2, h3 { line-height: 1.25; break-after: avoid; }
  header h1 { margin: .3em 0; font-size: 24pt; }
  h2 { margin: 1.35em 0 .5em; font-size: 15pt; }
  h3 { margin: 0 0 .4em; font-size: 12pt; }
  p { margin: .4em 0; orphans: 2; widows: 2; }
  ul { margin: .4em 0; padding-inline-start: 1.4em; }
  section article { border-top: 1px solid #d3ded5; padding: .8em 0; }
  blockquote { white-space: pre-wrap; border-inline-start: 2px solid #d3ded5;
    padding-inline-start: .8em; margin: .45em 0; }
  @media print { body { max-width: none; margin: 0; padding: 0; } }
`;

function createReportDocument(report: HTMLElement, title: string, language: "en" | "ar") {
  const doc = document.implementation.createHTMLDocument(title);
  doc.documentElement.lang = language;
  doc.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  const charset = doc.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  const viewport = doc.createElement("meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  const styles = doc.createElement("style");
  styles.textContent = proReportDocumentStyles;
  doc.head.prepend(charset, policy, viewport);
  doc.head.append(styles);
  doc.body.append(doc.importNode(report, true));
  return doc;
}

function downloadProReportFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function proReportFileName(site: string) {
  try {
    const host = new URL(site).hostname.replace(/[^a-z0-9.-]/gi, "-").slice(0, 100);
    if (host) return `${host}-audit-report`;
  } catch { /* Use the generic filename when there is no hostname. */ }
  return "client-audit-report";
}

type Logo = { url: string; width: number; height: number };

async function readProReportLogo(file: File): Promise<Logo> {
  if (file.size > proReportLogoLimits.bytes || !["image/png", "image/jpeg"].includes(file.type)) {
    throw new Error("Invalid logo type or size");
  }
  if (!readProReportLogoSize(new Uint8Array(await file.arrayBuffer()), file.type)) {
    throw new Error("Invalid logo header or dimensions");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const max = proReportLogoLimits.dimension;
    if (!bitmap.width || !bitmap.height || bitmap.width > max || bitmap.height > max) {
      throw new Error("Invalid decoded logo dimensions");
    }
    // Embed a bounded raster copy so the report includes neither file metadata nor remote assets.
    const scale = Math.min(1, 480 / bitmap.width, 160 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { url: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}

export function ProReportTools({ audit, userId }: { audit: Audit; userId: string }) {
  return <ProReportPanel key={JSON.stringify([userId, audit.id])} audit={audit} />;
}

function ProReportPanel({ audit }: { audit: Audit }) {
  const { language, t } = useUiLanguage();
  const label = (key: TextKey) => proReportText[key][language === "ar" ? 1 : 0];
  const id = useId();
  const report = useRef<HTMLElement>(null);
  const logoChange = useRef(0);
  const [brand, setBrand] = useState("");
  const [mode, setMode] = useState<"detailed"|"summary">("detailed");
  const summaryMode=mode==="summary";
  const summary=useMemo(()=>buildClientReportSummary(audit),[audit]);
  const reportTitle=label(summaryMode?"summaryTitle":"report");
  const [reportSections, setReportSections] = useState({ includeFindings: true, includePositives: true, includeEditorial: true });
  const [logo, setLogo] = useState<Logo>();
  const [loadingLogo, setLoadingLogo] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [reportMessage, setReportMessage] = useState<TextKey>();
  const [planMessage, setPlanMessage] = useState<TextKey>();

  const { findings, repairs, editorial, editorialSummary } = useMemo(() => buildProReport(audit), [audit]);
  const editorialActions = editorial.filter(item => item.suggestion.trim());
  const hasPlan = !!(repairs.length || editorialActions.length);
  const partial = audit.status !== "completed";
  const scope = [audit.config.country, audit.config.language, audit.config.device].filter(Boolean).join(" · ");
  const verification = (rule: string) => label(proReportVerification.get(rule) ?? "verifyScan");

  async function setLogoFile(file: File) {
    const change = ++logoChange.current;
    setLoadingLogo(true);
    setLogoError(false);
    try {
      const uploaded = await readProReportLogo(file);
      if (change === logoChange.current) setLogo(uploaded);
    } catch {
      if (change === logoChange.current) setLogoError(true);
    } finally {
      if (change === logoChange.current) setLoadingLogo(false);
    }
  }

  function clearLogo() {
    logoChange.current++;
    setLogo(undefined);
    setLoadingLogo(false);
    setLogoError(false);
  }

  function reportDocument() {
    if (!report.current) throw new Error("Report preview unavailable");
    return createReportDocument(report.current, reportTitle, language);
  }

  function reportFile() {
    const doc = reportDocument();
    return new File(["<!doctype html>\n", doc.documentElement.outerHTML], summaryMode ? "client-audit-summary.html" : `${proReportFileName(audit.url)}.html`, {
      type: "text/html",
    });
  }

  async function printReport() {
    setReportMessage(undefined);
    const popup = window.open("", "_blank");
    if (!popup) return setReportMessage("printBlocked");

    try {
      popup.opener = null;
      const doc = reportDocument();
      const target = popup.document;
      target.documentElement.lang = doc.documentElement.lang;
      target.documentElement.dir = doc.documentElement.dir;
      target.head.replaceChildren(...doc.head.childNodes);
      target.body.replaceChildren(...doc.body.childNodes);
      await target.querySelector("img")?.decode().catch(() => {});
      if (!popup.closed) {
        popup.focus();
        popup.print();
      }
    } catch {
      popup.close();
      setReportMessage("exportFailed");
    }
  }

  function downloadReport() {
    setReportMessage(undefined);
    try {
      downloadProReportFile(reportFile());
    } catch {
      setReportMessage("exportFailed");
    }
  }

  async function shareReport() {
    setReportMessage(undefined);
    try {
      const data = { files: [reportFile()], title: label("report") };
      if (!navigator.share || !navigator.canShare?.(data)) return setReportMessage("shareUnavailable");
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setReportMessage("shareFailed");
    }
  }

  function pageDetails(page: AuditPage | undefined, rule: string) {
    if (!page) return [];
    const fields = [
      ...(page.status > 0 ? [`HTTP ${page.status}`] : []),
      ...(typeof page.indexable === "boolean" ? [label(page.indexable ? "indexable" : "notIndexable")] : []),
      ...(page.title ? [`${label("title")} · ${JSON.stringify(page.title)}`] : []),
      ...(page.h1?.length ? [`H1 · ${page.h1.map(heading => JSON.stringify(heading)).join(", ")}`] : []),
    ];
    if (rule.startsWith("SEO-META-") && page.description) fields.push(`${label("description")} · ${JSON.stringify(page.description)}`);
    if (rule === "SEO-CAN-001" && page.canonical) fields.push(`${label("canonical")} · ${JSON.stringify(page.canonical)}`);
    if ((rule.includes("SCHEMA") || rule.includes("ENTITY")) && page.schema?.length) fields.push(`${label("schema")} · ${page.schema.map(type => JSON.stringify(type)).join(", ")}`);
    if (rule === "CRAWL-DUPLICATE-001" && Number.isFinite(page.words)) fields.push(`${label("wordCount")} · ${page.words}`);
    return fields;
  }

  function planText() {
    const lines = [label("plan"), audit.url, scope, `${label("collect")} · ${audit.createdAt}`];
    if (audit.synthetic) lines.push(label("synthetic"));
    if (partial) lines.push(label("partial"));
    lines.push("", label("sourceText"), "");
    for (const [index, { finding, pages }] of repairs.entries()) {
      lines.push(
        `${index + 1}. [${t(finding.severity)} · ${label(finding.kind === "Needs review" ? "review" : "observed")}] ${finding.title} (${finding.rule})`,
        ...pages.map(({ url, snapshot }) => `   - ${JSON.stringify(url)} · ${snapshot ? pageDetails(snapshot, finding.rule).join(" · ") : label("noSnapshot")}`),
        ...(pages.length ? [] : [`   ${label("noPages")}`]),
        `   ${label("evidence")} · ${JSON.stringify(finding.evidence)}`,
        `   ${label("action")} · ${finding.recommendation}`,
        `   ${label("verify")} · ${verification(finding.rule)}`, "",
      );
    }
    if (editorialActions.length) {
      lines.push(label("editorial"), label("editorialNote"), "");
      for (const item of editorialActions) {
        lines.push(
          `- ${JSON.stringify(item.phrase)} · ${label(item.fit)} · ${JSON.stringify(item.url)}`,
          `  ${label("evidence")} · ${JSON.stringify(item.quote)}`,
          ...(item.reason ? [`  ${item.reason}`] : []),
          `  ${label("action")} · ${item.suggestion}`,
          `  ${label("verify")} · ${label("verifyContent")}`, "",
        );
      }
    }
    return lines.join("\n");
  }

  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(planText());
      setPlanMessage("copied");
    } catch {
      setPlanMessage("copyError");
    }
  }

  function downloadPlan() {
    setPlanMessage(undefined);
    try {
      downloadProReportFile(new File([planText()], "seo-repair-plan.txt", { type: "text/plain;charset=utf-8" }));
    } catch {
      setPlanMessage("planDownloadError");
    }
  }

  function renderEditorial(items: ReportView["editorial"], forPlan = false) {
    const Heading = forPlan ? "h3" : "h2";
    return items.length > 0 && (
      <section>
        <Heading>{label("editorial")}</Heading>
        <p>{label("editorialNote")}</p>
        {!forPlan && editorialSummary && <p dir="auto">{editorialSummary}</p>}
        {items.map((item, index) => (
          <article key={`${item.source}-${index}`} className="evidence-positive">
            <div>
              <strong><bdi>{item.phrase}</bdi> · {label(item.fit)}</strong>
              <p dir="ltr">{item.url}</p>
              <blockquote dir="auto">{item.quote}</blockquote>
              {item.reason && <p dir="auto">{item.reason}</p>}
              {item.suggestion && <p>{label("action")} · <bdi>{item.suggestion}</bdi></p>}
              {forPlan && <p>{label("verify")} · {label("verifyContent")}</p>}
            </div>
          </article>
        ))}
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16, minWidth: 0, overflowWrap: "anywhere" }}>
      <section className="panel prompt-preview" aria-labelledby={`${id}-report`}>
        <div className="section-heading"><h2 id={`${id}-report`}>{label("report")}</h2></div>
        <form onSubmit={event => event.preventDefault()}>
          <label>{label("brand")}
            <input type="text" dir="auto" maxLength={100} value={brand} onChange={event => setBrand(event.target.value)} />
          </label>
          <label>{label("logo")}
            <input type="file" accept="image/png,image/jpeg" aria-describedby={`${id}-logo-help`}
              aria-invalid={logoError || undefined} onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void setLogoFile(file);
              }} />
          </label>
          <p className="muted" id={`${id}-logo-help`}>{label("logoLimits")}</p>
          {logoError && <p className="form-error" role="alert">{label("logoError")}</p>}
          {logo && <p><img src={logo.url} alt={label("logoPreview")} style={{ maxWidth: 120, maxHeight: 40 }} />{" "}
            <button type="button" className="btn" onClick={clearLogo}>{label("removeLogo")}</button>
          </p>}
          <label>{label("reportMode")}
            <select value={mode} onChange={event=>{setMode(event.target.value==="summary"?"summary":"detailed");setReportMessage(undefined);}}>
              <option value="detailed">{label("detailedMode")}</option>
              <option value="summary">{label("summaryMode")}</option>
            </select>
          </label>
          {summaryMode && <p className="muted">{label("summaryHelp")}</p>}
          {!summaryMode && <fieldset className="mt-3 grid gap-2">
            <legend className="font-semibold">{label("sections")}</legend>
            {(Object.keys(reportSections) as (keyof typeof reportSections)[]).map(section => (
              <label key={section} className="flex items-center gap-2">
                <input type="checkbox" checked={reportSections[section]}
                  onChange={event => {
                    const checked = event.target.checked;
                    setReportSections(previous => ({ ...previous, [section]: checked }));
                  }} />
                {label(section)}
              </label>
            ))}
          </fieldset>}
        </form>
        <div className="prompt-actions" style={{ flexWrap: "wrap", marginBlock: 16 }}>
          <button type="button" className="btn primary" disabled={loadingLogo} onClick={printReport}>{label("print")}</button>
          <button type="button" className="btn" disabled={loadingLogo} onClick={downloadReport}>{label("download")}</button>
          <button type="button" className="btn" disabled={loadingLogo} onClick={shareReport}>{label("share")}</button>
        </div>
        <div aria-live="polite">{reportMessage && <p className="muted">{label(reportMessage)}</p>}</div>
        <details className="evidence-file" key={mode} open={summaryMode || undefined}>
          <summary>{label("preview")}</summary>
          <article ref={report} style={{ overflowWrap: "anywhere" }}>
            <header>
              {logo && <img src={logo.url} alt={brand.trim() ? "" : label("logo")} width={Math.max(1, Math.round(logo.width / 2))}
                height={Math.max(1, Math.round(logo.height / 2))} style={{ maxWidth: "100%", height: "auto" }} />}
              {brand.trim() && <p dir="auto"><strong>{brand.trim()}</strong></p>}
              <h1>{reportTitle}</h1>
              {!summaryMode && audit.name && <p dir="auto"><strong>{audit.name}</strong></p>}
              {!summaryMode && <p dir="ltr">{audit.url}</p>}
              {audit.synthetic && <p><strong>{label("synthetic")}</strong></p>}
              {partial && <p><strong>{label("partial")}</strong></p>}
              {!summaryMode && audit.createdAt && <p>{label("collect")} · <bdi>{audit.createdAt}</bdi></p>}
              {!summaryMode && audit.completedAt && <p>{label("completed")} · <bdi>{audit.completedAt}</bdi></p>}
              {!summaryMode && scope && <p>{label("scope")} · <bdi>{scope}</bdi></p>}
              <p>{label("pages")} · {summary.checkedPages}</p>
              <p>{label("overall")} · {(summaryMode ? summary.overall : audit.score) == null ? label("unavailable") : `${summaryMode ? summary.overall : audit.score}/100`}</p>
            </header>
            {summaryMode && <>
              {summary.scores.length > 0 && <section>
                <h2>{label("scores")}</h2>
                <ul>{summary.scores.map(score=><li key={score.category}>{t(score.category)} · {score.value===null ? label("unavailable") : `${score.value}/100`}</li>)}</ul>
              </section>}
              <section>
                <h2>{label("findingCounts")}</h2>
                <p>{label("recordedOnly")}</p>
                <ul>{summary.findingCounts.map(row=><li key={row.severity}>{t(row.severity)} · {label("observed")}: {row.observed} · {label("review")}: {row.review}</li>)}</ul>
              </section>
            </>}
            {!summaryMode && audit.scores.length > 0 && <section>
              <h2>{label("scores")}</h2>
              <ul>{audit.scores.map(score => <li key={score.category}>{t(score.category)} · {score.value == null ? label("unavailable") : `${score.value}/100`}{score.note && <> · <bdi>{t(score.note)}</bdi></>}</li>)}</ul>
            </section>}
            {!summaryMode && reportSections.includeFindings && <section>
              <h2>{label("findings")}</h2>
              {findings.length === 0 && <p>{label("noFindings")}</p>}
              {findings.map(({ finding, pages }) => (
                <article className="evidence-positive" key={finding.id}>
                  <div>
                    <h3 dir="auto">{finding.title}</h3>
                    <p>{t(finding.category)} · {t(finding.severity)} · {label(finding.kind === "Needs review" ? "review" : "observed")} · <bdi>{finding.rule}</bdi></p>
                    {pages.length > 0 && <ul>{pages.map(({ url }) => <li dir="ltr" key={url}>{url}</li>)}</ul>}
                    {finding.evidence.trim() && <blockquote dir="auto">{finding.evidence}</blockquote>}
                    {finding.recommendation.trim() && <p>{label("action")} · <bdi>{finding.recommendation}</bdi></p>}
                  </div>
                </article>
              ))}
            </section>}
            {!summaryMode && reportSections.includePositives && !!audit.positives?.length && <section>
              <h2>{label("positive")}</h2>
              {audit.positives.map(signal => (
                <article className="evidence-positive" key={signal.id}>
                  <div><h3 dir="auto">{signal.title}</h3><blockquote dir="auto">{signal.evidence}</blockquote>
                    {signal.pages.length > 0 && <ul>{signal.pages.map(page => <li dir="ltr" key={page}>{page}</li>)}</ul>}
                  </div>
                </article>
              ))}
            </section>}
            {!summaryMode && reportSections.includeEditorial && renderEditorial(editorial)}
          </article>
        </details>
      </section>

      <section className="panel prompt-preview" aria-labelledby={`${id}-plan`}>
        <div className="section-heading"><h2 id={`${id}-plan`}>{label("plan")}</h2></div>
        {audit.synthetic && <p className="muted">{label("synthetic")}</p>}
        {partial && <p className="muted">{label("partial")}</p>}
        {repairs.length > 0 ? <p className="muted">{label("planOrder")}</p> : <p className="muted">{label("noPlan")}</p>}
        {hasPlan && <div className="prompt-actions" style={{ flexWrap: "wrap", marginBlock: 16 }}>
          <button type="button" className="btn" onClick={downloadPlan}>{label("downloadPlan")}</button>
          <button type="button" className="btn primary" onClick={copyPlan}>{label("copy")}</button>
        </div>}
        <div aria-live="polite">{planMessage && <p className="muted">{label(planMessage)}</p>}</div>
        {repairs.map(({ finding, pages }, index) => (
          <article className="evidence-positive" key={finding.id}>
            <div style={{ minWidth: 0 }}>
              <h3>{index + 1}. <bdi>{finding.title}</bdi></h3>
              <p>{t(finding.severity)} · {label(finding.kind === "Needs review" ? "review" : "observed")} · <bdi>{finding.rule}</bdi></p>
              <p>{label("action")} · <bdi>{finding.recommendation}</bdi></p>
              <p>{label("verify")} · {verification(finding.rule)}</p>
              <details className="evidence-file" style={{ marginTop: 8 }}>
                <summary>{label("affected")} · {pages.length} · {label("evidence")}</summary>
                {pages.length > 0 ? <ul>{pages.map(({ url, snapshot }) => (
                  <li key={url}><bdi dir="ltr">{url}</bdi><p dir="auto">{snapshot ? pageDetails(snapshot, finding.rule).join(" · ") : label("noSnapshot")}</p></li>
                ))}</ul> : <p>{label("noPages")}</p>}
                <pre dir="auto">{finding.evidence}</pre>
              </details>
            </div>
          </article>
        ))}
        {renderEditorial(editorialActions, true)}
      </section>
    </div>
  );
}
