"use client";
import { showAiVisibility } from "@/lib/release-flags";

import { useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChartBar, Code, Crosshair, Gauge, Globe, ListChecks, MagnifyingGlass, TextAa } from '@phosphor-icons/react';
import styles from '@/app/audit-v2.module.css';
import type { Audit } from "@/lib/types";
import type { ReturnPageComparison } from "@/lib/page-snapshot-comparison";
import { AuditActions } from "./audit-actions";
import { AuditAiVisibility } from './audit-ai-visibility';
import { useUiLanguage } from '@/components/ui-language';
import { compareAuditV2Scores } from '@/lib/audit-v2-comparison';
import { maxImportedUrls, normalizeScanUrl } from '@/lib/crawl-scope';
import { explainAuditV2Score, type AuditV2Category, type AuditV2Check, type AuditV2Report, type AuditV2ScoreDeduction } from '@/lib/audit-v2';

type Copy = readonly [english: string, arabic: string];
type Localize = (copy: Copy) => string;
type FormatNumber = (value: number) => string;
type FormatDate = (value: string | null) => ReactNode;

const categories = {
  technical: ['Technical SEO', 'تحسين محركات البحث التقني'],
  content: ['Content and search intent', 'المحتوى ونية البحث'],
  on_page: ['On-page SEO', 'تحسين عناصر الصفحة'],
  performance: ['Performance and UX', 'الأداء وتجربة المستخدم'],
  aeo: ['AEO answer quality', 'جودة الإجابات (AEO)'],
  geo: ['GEO readiness', 'الجاهزية لمحركات البحث التوليدية (GEO)'],
  aio: ['AIO citation quality', 'جودة الاستشهادات في المحتوى (AIO)'],
} satisfies Record<AuditV2Category, Copy>;

const aiCategories = new Set<AuditV2Category>(['aeo', 'geo', 'aio']);

const severity = {
  critical: ['Critical', 'حرج'],
  high: ['High', 'مرتفع'],
  medium: ['Medium', 'متوسط'],
  low: ['Low', 'منخفض'],
  notice: ['Notice', 'ملاحظة'],
} satisfies Record<AuditV2Check['severity'], Copy>;

const status = {
  observed: ['Observed', 'مرصود'],
  needs_review: ['Needs review', 'يحتاج إلى مراجعة'],
  unknown: ['Not tested or unknown', 'غير مفحوص أو غير معروف'],
  not_applicable: ['Not applicable', 'لا ينطبق'],
  passed: ['Passed', 'اجتاز الفحص'],
} satisfies Record<AuditV2Check['status'], Copy>;

const scope = {
  url: ['URL', 'رابط'],
  template: ['Template', 'قالب'],
  site: ['Site', 'الموقع'],
} satisfies Record<AuditV2Check['scope'], Copy>;

const confidence = {
  low: ['Low', 'منخفضة'],
  medium: ['Medium', 'متوسطة'],
  high: ['High', 'مرتفعة'],
} satisfies Record<NonNullable<AuditV2Report['categories'][number]['confidence']>, Copy>;

const impact = {
  indexing: ['Indexing', 'الفهرسة'],
  ranking: ['Search ranking', 'الترتيب في البحث'],
  content: ['Content', 'المحتوى'],
  ux: ['User experience', 'تجربة المستخدم'],
  ai_discovery: ['AI discovery', 'الاكتشاف عبر الذكاء الاصطناعي'],
  compliance: ['Compliance', 'الامتثال'],
  unknown: ['Unknown', 'غير معروف'],
} satisfies Record<AuditV2Check['impact'], Copy>;

const effort = {
  small: ['Small', 'قليل'],
  medium: ['Medium', 'متوسط'],
  large: ['Large', 'كبير'],
  unknown: ['Unknown', 'غير معروف'],
} satisfies Record<AuditV2Check['estimatedEffort'], Copy>;

const state = {
  insufficient: ['Not enough data', 'البيانات غير كافية'],
  provisional: ['Provisional', 'مؤقتة'],
  measured: ['Measured', 'مقاسة'],
} satisfies Record<AuditV2Report['overall']['state'], Copy>;

const crawlReasons: Record<string, Copy> = {
  exhausted: ['Crawl queue exhausted', 'انتهت قائمة الروابط المتاحة للزحف'],
  page_limit: ['Page limit reached', 'تم بلوغ الحد الأقصى للصفحات'],
  time_limit: ['Time limit reached', 'تم بلوغ الحد الزمني'],
  robots: ['Blocked by robots.txt', 'محظور في robots.txt'],
  depth: ['Beyond the depth limit', 'تجاوز حد العمق'],
  timeout: ['Request timed out', 'انتهت مهلة الطلب'],
  request_failed: ['Request failed', 'فشل الطلب'],
  non_html: ['Non-HTML response', 'استجابة من نوع غير HTML'],
  redirectAliases: ['Redirect aliases', 'روابط بديلة تعيد التوجيه'],
  canonicalAliases: ['Canonical aliases', 'روابط بديلة للرابط الأساسي'],
  failedOrNonHtml: ['Failed or non-HTML responses', 'استجابات فاشلة أو من نوع غير HTML'],
  non2xxHtml: ['HTML responses outside 2xx', 'استجابات HTML خارج نطاق 2xx'],
  v2HtmlBudget: ['Beyond the v2 evidence limit', 'تجاوز حد الأدلة في الإصدار الثاني'],
  browserRenderFailures: ['Browser rendering failures', 'عمليات عرض فاشلة في المتصفح'],
};

const queryStates: Record<string, Copy> = {
  citations_observed: ['Citations observed', 'رُصدت استشهادات'],
  no_citations_returned: ['No citations returned', 'لم تُرجع استشهادات'],
  data_incomplete: ['Incomplete data', 'بيانات غير مكتملة'],
  feature_not_returned: ['AI Overview not observed', 'لم يُرصد ملخص الذكاء الاصطناعي'],
  provider_unavailable: ['Provider unavailable', 'المزوّد غير متاح'],
};

const categoryIcons = { technical: Crosshair, content: TextAa, on_page: MagnifyingGlass,
  performance: Gauge, aeo: ListChecks, geo: Globe, aio: Code } satisfies Record<AuditV2Category, typeof Code>;

const unknown = ['Unknown', 'غير معروف'] as const;
const unknownSource = ['Source unavailable', 'مصدر القياس غير متاح'] as const;
const unavailable = ['Unavailable', 'غير متاح'] as const;
const sourceLabel = ['Source', 'المصدر'] as const;
const coverageLabel = ['Coverage', 'التغطية'] as const;
const confidenceLabel = ['Confidence', 'الثقة'] as const;
const initialFilters = { category: '', severity: '', status: '', scope: '', confidence: '', url: '', rule: '' };

function useReportFormat() {
  const { language } = useUiLanguage();
  const l: Localize = (copy) => copy[language === 'ar' ? 1 : 0];
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const score = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

  function formatDate(value: string | null) {
    const parsed = value ? new Date(value) : null;
    if (!parsed || !Number.isFinite(parsed.getTime())) return l(unavailable);
    return <time dateTime={value ?? undefined}>{date.format(parsed)} <bdi>UTC</bdi></time>;
  }

  return { l, number: number.format, score: score.format, percent: percent.format, date: formatDate, direction: language === 'ar' ? 'rtl' as const : 'ltr' as const };
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function ReportLink({ value }: { value: string }) {
  try {
    const url = new URL(value);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return <a className={styles.link} href={url.href} target="_blank" rel="noopener noreferrer"><bdi>{value}</bdi></a>;
    }
  } catch {
    // An evidence value may be a path or a malformed URL.
  }
  return <bdi>{value}</bdi>;
}

function Score({ value, format, total }: { value: number; format: FormatNumber; total: string }) {
  return <bdi className={styles.score}>{format(value)} <small>/ {total}</small></bdi>;
}

function deductionLabel(penalty: number, number: FormatNumber, l: Localize) {
  return penalty < 0.01 ? l(['Less than 0.01 pts', 'أقل من ٠٫٠١ نقطة']) : l([`−${number(penalty)} pts`, `−${number(penalty)} نقطة`]);
}

function CategoryCard({ entry, format, deductions, report }: {
  entry: AuditV2Report['categories'][number];
  report: AuditV2Report;
  deductions: AuditV2ScoreDeduction[] | null;
  format: ReturnType<typeof useReportFormat>;
}) {
  const { l, number, score, percent } = format;
  const Icon = categoryIcons[entry.category];
  const relevant = report.checks.filter(check=>check.category===entry.category);
  const missing = relevant.filter(check=>check.status==="unknown").slice(0,3);
  const counted = relevant.filter(check=>["observed","needs_review","passed"].includes(check.status));
  const reason = report.scoringInputs?.sampleUrls?.length === 0
    ? l(["No pages were captured for scoring in this run.", "ما انحفظت صفحات صالحة للتقييم بهذا الفحص."])
    : entry.category === "performance" && !report.performance?.measured
      ? l(["No completed Lighthouse measurement was saved.", "ما انحفظ قياس Lighthouse مكتمل."])
      : counted.length > 0 && counted.every(check=>check.severity==="notice")
        ? l(["Saved checks here were informational; they are not enough to calculate a score.", "الفحوص المحفوظة هون معلوماتية وما بتكفي لحساب درجة."])
        : entry.eligiblePages === 0 && relevant.length > 0
          ? l(["No sampled page was eligible for scoring in this section.", "ولا صفحة من العينة كانت مؤهلة للتقييم بهاي الفئة."])
          : relevant.length === 0
            ? l(["This report did not save check results for this section.", "هذا التقرير ما حفظ نتائج فحص لهاي الفئة."])
            : l(["The saved checks did not provide enough measurable evidence for a score.", "الفحوص المحفوظة ما وفرت أدلة كافية لحساب الدرجة."]);
  return (
    <article className={`panel ${styles.categoryCard}`} data-family={aiCategories.has(entry.category) ? "ai" : "web"}>
      <header className={styles.categoryHeader}>
        <span className={styles.iconBadge}><Icon size={19} aria-hidden="true" /></span>
        <h3>{l(categories[entry.category])}</h3>
      </header>
      <div className={styles.scoreLine}>
        {entry.score !== null ? <Score value={entry.score} format={score} total={number(100)} /> : <span className={styles.emptyScore} aria-hidden="true">—</span>}
        <span className={styles.tag} data-state={entry.state}>{l(state[entry.state])}</span>
      </div>
      <div className={styles.scoreTrack} aria-hidden="true">
        {entry.score !== null && <span style={{ inlineSize: `${Math.max(0, Math.min(100, entry.score))}%` }} />}
      </div>
      <dl className={styles.categoryStats}>
        <Fact label={l(['Pages affected', 'صفحات متأثرة'])}>{number(entry.affectedPages)}</Fact>
        <Fact label={l(['Scored issues', 'مشكلات مؤثرة'])}>{number(entry.impactingIssues)}</Fact>
      </dl>
      {entry.score === null && <div className={styles.stack}>
        <strong>{l(["Why there is no score","ليش ما في درجة؟"])}</strong>
        <p className="muted">{reason}</p>
        {missing.length > 0 && <details className={styles.miniDetails}>
          <summary>{l(["See what was not measured","شوف الفحوص اللي ما انقاست"])}</summary>
          <ul className={styles.list}>{missing.map((check, index)=>{
            const hint=check.evidence[0]?.observedValue;
            return <li key={check.ruleId+index}><span dir="auto">{check.title}</span>
              {!!hint && <p className="muted" dir="auto">{hint}</p>}</li>;
          })}</ul>
        </details>}
        <small className="muted">{l(["Not scored. No points were deducted for missing data.", "غير مقاس. ما انخصمت نقاط بسبب نقص البيانات."])}</small>
      </div>}
      <details className={styles.miniDetails}>
        <summary>{l(['Measurement details', 'تفاصيل القياس'])}</summary>
        <dl className={styles.facts}>
          <Fact label={l(coverageLabel)}>{entry.coverage === null ? l(unknown) : percent(entry.coverage)}</Fact>
          <Fact label={l(confidenceLabel)}>{entry.confidence === null ? l(unavailable) : l(confidence[entry.confidence])}</Fact>
          <Fact label={l(['Eligible pages', 'الصفحات المؤهلة'])}>{number(entry.eligiblePages)}</Fact>
          <Fact label={l(sourceLabel)}>{entry.source ? <bdi>{entry.source}</bdi> : l(unknownSource)}</Fact>
        </dl>
      </details>
      {entry.score !== null && <details className={styles.miniDetails}>
        <summary>{l(['What affected this score?', 'شو أثّر على الدرجة؟'])}</summary>
        {entry.category === 'performance' ? <p className="muted">{l(['This score comes from Lighthouse, not deductions from findings.', 'هذه الدرجة من Lighthouse، مش من خصم نقاط المشكلات.'])}</p>
          : deductions === null ? <p className="muted">{l(['Exact deductions cannot be verified for this saved scan.', 'لا يمكن التحقق من الخصومات الدقيقة لهذا الفحص المحفوظ.'])}</p>
          : deductions.length ? <>
            <ul className={styles.deductionList}>{deductions.map(({check, penalty, affectedPages, eligiblePages}) => (
              <li key={check.rootCauseGroup ?? check.dedupeKey}>
                <span dir="auto">{check.title}</span>
                <bdi>{deductionLabel(penalty, number, l)}</bdi>
                <small className="muted">{check.scope === 'site' ? l(['Site-wide', 'على مستوى الموقع']) : l([
                  `${number(affectedPages)} of ${number(eligiblePages)} sampled pages affected`,
                  `${number(affectedPages)} من ${number(eligiblePages)} صفحة في العينة تأثرت`,
                ])}{check.status === 'needs_review' && <> · {l(status.needs_review)}</>}</small>
              </li>
            ))}</ul>
            <p className="muted">{l(['Related causes count once. These deductions are applied before the score floor of 0.', 'يُحسب السبب المشترك مرة واحدة. تُطبّق الخصومات قبل الحد الأدنى للدرجة (٠).'])}</p>
          </> : <p className="muted">{l(['No deductions in this section.', 'ما في خصومات في هذا القسم.'])}</p>}
        {entry.category === 'aio' && <p className="muted">{l(['AIO has its own score and does not change the overall score.', 'درجة AIO مستقلة وما بتغيّر الدرجة العامة.'])}</p>}
      </details>}
    </article>
  );
}

function VisibilityCard({ title, metric, l, number, date }: {
  title: string;
  metric: AuditV2Report['visibility']['ai'];
  l: Localize;
  number: FormatNumber;
  date: FormatDate;
}) {
  const measured = metric.observations > 0 && !!metric.latestAt &&
    Number.isFinite(Date.parse(metric.latestAt)) && metric.sources.some(source => source.trim().length > 0);
  return (
    <article className={`panel ${styles.card}`}>
      <h3>{title}</h3>
      {measured ? (
        <dl className={styles.facts}>
          <Fact label={l(['Observations', 'المشاهدات المسجّلة'])}>{number(metric.observations)}</Fact>
          <Fact label={l(['Latest observation', 'آخر مشاهدة'])}>{date(metric.latestAt)}</Fact>
          <Fact label={l(['Sources', 'المصادر'])}><bdi>{metric.sources.filter(Boolean).join(' · ')}</bdi></Fact>
        </dl>
      ) : <p className="muted">{l(['Not measured', 'لم يُقَس'])}</p>}
    </article>
  );
}

function QueryDetails({ queries, format }: {
  queries: NonNullable<AuditV2Report['visibility']['aiQueries']>;
  format: ReturnType<typeof useReportFormat>;
}) {
  const { l, number, date } = format;
  return (
    <details className={`panel ${styles.disclosure}`}>
      <summary><strong>{l(['AI visibility query results', 'نتائج استعلامات الظهور في الذكاء الاصطناعي'])} · {number(queries.length)}</strong></summary>
      <div className={styles.detailBody}>
        <ul className={styles.evidence}>{queries.map((query, index) => (
          <li key={index}>
            <h4 dir="auto">{query.phrase || l(['Query unavailable', 'الاستعلام غير متاح'])}</h4>
            <dl className={styles.facts}>
              <Fact label={l(['Engine', 'المحرّك'])}><bdi>{query.engine || l(unavailable)}</bdi></Fact>
              <Fact label={l(sourceLabel)}><bdi>{query.provider || l(unknownSource)}</bdi></Fact>
              <Fact label={l(['Measured at', 'وقت القياس'])}>{date(query.checkedAt)}</Fact>
              <Fact label={l(['Language', 'اللغة'])}><bdi>{query.language || l(unavailable)}</bdi></Fact>
              <Fact label={l(['Market', 'السوق'])}><bdi>{query.market || l(unavailable)}</bdi></Fact>
              <Fact label={l(['Device profile', 'ملف الجهاز'])}><bdi>{query.device || l(unavailable)}</bdi></Fact>
              <Fact label={l(['Result', 'النتيجة'])}>
                {Object.hasOwn(queryStates, query.state) ? l(queryStates[query.state]) : <bdi>{query.state}</bdi>}
              </Fact>
              {query.state === 'citations_observed' && (
                <Fact label={l(['Site citations / all citations', 'استشهادات الموقع / كل الاستشهادات'])}>
                  <bdi>{number(query.siteCitations)} / {number(query.citations)}</bdi>
                </Fact>
              )}
            </dl>
          </li>
        ))}</ul>
      </div>
    </details>
  );
}

function CrawlCard({ crawl, format }: { crawl: AuditV2Report['crawl']; format: ReturnType<typeof useReportFormat> }) {
  const { l, number, percent } = format;
  const excluded = Object.entries(crawl.excluded ?? {}).filter(([, count]) => count > 0);
  const reasonLabel = (reason: string) => Object.hasOwn(crawlReasons, reason)
    ? l(crawlReasons[reason])
    : <bdi>{reason}</bdi>;
  return (
    <section className={`panel ${styles.card}`}>
      <h3>{l(['Crawl coverage', 'تغطية الزحف'])}</h3>
      <dl className={styles.facts}>
        <Fact label={l(['Whole-site coverage', 'تغطية الموقع بالكامل'])}>{crawl.coverage === null ? l(unknown) : percent(crawl.coverage)}</Fact>
        {crawl.sampleCoverage != null && <Fact label={l(['Coverage of discovered URLs', 'تغطية الروابط المكتشفة'])}>{percent(crawl.sampleCoverage)}</Fact>}
        {crawl.startUrl && <Fact label={l(['Start URL', 'رابط بدء الزحف'])}><ReportLink value={crawl.startUrl} /></Fact>}
        <Fact label={l(['Discovered URLs', 'الروابط المكتشفة'])}>{crawl.discovered === null ? l(unknown) : number(crawl.discovered)}</Fact>
        <Fact label={l(['Analyzed pages', 'الصفحات المحلّلة'])}>{number(crawl.analyzed)}</Fact>
        <Fact label={l(['Eligible pages', 'الصفحات المؤهلة'])}>{number(crawl.eligible)}</Fact>
        <Fact label={l(['Page limit', 'الحد الأقصى للصفحات'])}>{number(crawl.limits.pages)}</Fact>
        <Fact label={l(['Depth limit', 'حد عمق الزحف'])}>{crawl.limits.depth === null ? l(unavailable) : number(crawl.limits.depth)}</Fact>
        {crawl.limits.seconds != null && <Fact label={l(['Time limit in seconds', 'الحد الزمني بالثواني'])}>{number(crawl.limits.seconds)}</Fact>}
        {crawl.end && <Fact label={l(['Crawl end reason', 'سبب انتهاء الزحف'])}>{reasonLabel(crawl.end)}</Fact>}
      </dl>
      {crawl.coverage === null && <p className={styles.note}>{l([
        'The crawl can report coverage of discovered URLs, not the size or coverage of the entire site.',
        'الفحص بيقدر يوضح تغطية الروابط اللي اكتشفها، مش حجم الموقع أو تغطيته بالكامل.',
      ])}</p>}
      {crawl.inventoryLimited && <p className={styles.note}>{l([
        'The crawl recorded a limited inventory of discovered URLs.',
        'سجّل الزحف قائمة محدودة من الروابط المكتشفة.',
      ])}</p>}
      {(crawl.end === 'page_limit' || crawl.end === 'time_limit') && <p className={styles.note}>{l([
        'The crawl ended before all queued URLs were checked.',
        'انتهى الزحف قبل فحص كل الروابط في القائمة.',
      ])}</p>}
      {(crawl.skipped.length > 0 || excluded.length > 0) && (
        <details className={styles.miniDetails}>
          <summary>{l(['Skipped and excluded URLs', 'الروابط المتخطاة والمستبعدة'])}</summary>
          <ul className={styles.list}>
            {crawl.skipped.map(({ reason, count, examples }) => (
              <li key={reason}>
                {reasonLabel(reason)} · {number(count)}
                {examples.length > 0 && <ul className={styles.list}>{examples.map(url => <li key={url}><ReportLink value={url} /></li>)}</ul>}
              </li>
            ))}
            {excluded.map(([reason, count]) => <li key={`excluded-${reason}`}>{reasonLabel(reason)} · {number(count)}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}

function Methodology({ report, format }: { report: AuditV2Report; format: ReturnType<typeof useReportFormat> }) {
  const { l, date, number } = format;
  const untested = report.categories.filter(entry => entry.unknownRules.length > 0);
  return (
    <details className={`panel ${styles.disclosure}`}>
      <summary><strong>{l(['Methodology and evidence', 'المنهجية والأدلة'])}</strong></summary>
      <div className={styles.detailBody}>
        <p>{l([
          'The overall score uses available weighted sections. Coverage and confidence reflect the pages and evidence available to each section. Provisional scores can change when more pages or checks are included.',
          'تُحسب الدرجة العامة من الأقسام المتاحة وفق أوزانها. تعكس التغطية والثقة الصفحات والأدلة المتاحة لكل قسم. قد تتغيّر الدرجات المؤقتة عند توسيع عينة الصفحات أو إجراء فحوص إضافية.',
        ])}</p>
        <dl className={styles.facts}>
          <Fact label={l(['Audit version', 'إصدار التدقيق'])}><bdi>{report.auditVersion}</bdi></Fact>
          <Fact label={l(['Rule version', 'إصدار القواعد'])}><bdi>{report.ruleVersion}</bdi></Fact>
          {report.semantic && <>
            <Fact label={l(['Semantic review provider', 'مزود المراجعة الدلالية'])}><bdi>{report.semantic.provider}</bdi></Fact>
            <Fact label={l(['Model', 'النموذج'])}><bdi>{report.semantic.model}</bdi></Fact>
            <Fact label={l(['Prompt version', 'إصدار تعليمات النموذج'])}><bdi>{report.semantic.promptVersion}</bdi></Fact>
            <Fact label={l(['Reviewed at', 'وقت المراجعة'])}>{date(report.semantic.reviewedAt)}</Fact>
          </>}
        </dl>
        {report.performance && (
          <div className={styles.stack}>
            <h4>{l(['Lab performance measurements', 'قياسات الأداء المختبرية'])}</h4>
            <dl className={styles.facts}>
              <Fact label={l(sourceLabel)}><bdi>{report.performance.source}</bdi></Fact>
              <Fact label={l(['Device profile', 'ملف الجهاز'])}><bdi>{report.performance.device}</bdi></Fact>
              <Fact label={l(['Measurements completed', 'القياسات المكتملة'])}><bdi>{number(report.performance.measured)} / {number(report.performance.eligible)}</bdi></Fact>
              <Fact label={l(['Score range', 'نطاق الدرجات'])}><bdi>{number(report.performance.min)}–{number(report.performance.max)}</bdi></Fact>
              <Fact label={l(['Measured at', 'وقت القياس'])}>{date(report.performance.measuredAt)}</Fact>
              {report.performance.accessibility != null && (
                <Fact label={l(['Lab accessibility score', 'درجة إمكانية الوصول في المختبر'])}>
                  <Score value={report.performance.accessibility} format={format.score} total={number(100)} />
                </Fact>
              )}
            </dl>
          </div>
        )}
        {report.fieldPerformance && <div className={styles.stack}>
          <h4>{l(["Core Web Vitals · field data","مؤشرات أداء الويب الأساسية · بيانات المستخدمين"])}</h4>
          <dl className={styles.facts}>
            <Fact label={l(sourceLabel)}>CrUX · <bdi>{report.fieldPerformance.formFactor}</bdi></Fact>
            <Fact label={l(["Collection window","فترة جمع البيانات"])}><bdi>{report.fieldPerformance.from} – {report.fieldPerformance.to}</bdi></Fact>
            <Fact label="LCP (p75)">{report.fieldPerformance.lcp==null ? l(unavailable) : <bdi>{number(report.fieldPerformance.lcp)} ms</bdi>}</Fact>
            <Fact label="INP (p75)">{report.fieldPerformance.inp==null ? l(unavailable) : <bdi>{number(report.fieldPerformance.inp)} ms</bdi>}</Fact>
            <Fact label="CLS (p75)">{report.fieldPerformance.cls==null ? l(unavailable) : <bdi>{number(report.fieldPerformance.cls)}</bdi>}</Fact>
          </dl>
        </div>}
        {untested.length > 0 && <div className={styles.stack}>
          <h4>{l(['Checks with missing data', 'فحوص ببيانات ناقصة'])}</h4>
          <ul className={styles.list}>
            {untested.map(entry => <li key={entry.category}>
              {l(categories[entry.category])} · <bdi>{entry.unknownRules.join(' · ')}</bdi>
            </li>)}
          </ul>
        </div>}
      </div>
    </details>
  );
}

function SemanticAssessments({ assessments, format }: {
  assessments: NonNullable<AuditV2Report["assessments"]>; format: ReturnType<typeof useReportFormat>;
}) {
  const { l, number, percent } = format;
  const ratingLabels: Record<string, Copy> = {
    intent_satisfaction:["Intent satisfaction","تحقيق نية البحث"],
    topical_coverage:["Topical coverage","تغطية الموضوع"],
    accuracy_evidence:["Accuracy and evidence","الدقة والأدلة"],
    originality:["Originality","الأصالة"],
    clarity:["Clarity","الوضوح"],
    specificity:["Specificity","التفاصيل"],
    freshness:["Freshness","حداثة المحتوى"],
    trust_authorship:["Trust and authorship","الموثوقية ونسبة التأليف"],
    ux_readability:["Readability","سهولة القراءة"],
    usefulness:["Usefulness","الفائدة"],
  };
  return <details className={`panel ${styles.disclosure}`}>
    <summary><strong>{l(["Model-assisted content review","مراجعة المحتوى بمساعدة النموذج"])} · {number(assessments.length)}</strong></summary>
    <div className={styles.detailBody}>
      <p className="muted">{l(["These excerpt-level ratings need human review. Missing dimensions remain unmeasured.","تحتاج تقييمات المقتطفات إلى مراجعة بشرية. الأبعاد غير المتاحة تبقى بلا قياس."])}</p>
      <ul className={styles.evidence}>{assessments.map(page=><li key={page.url}>
        <ReportLink value={page.url} />
        {page.classification && <p><bdi>{page.classification.pageType.replaceAll("_"," ")} · {page.classification.intent.replaceAll("_"," ")}</bdi> · {percent(page.classification.confidence)}<br/><q dir="auto">{page.classification.quote}</q></p>}
        <dl className={styles.facts}>{page.content.map(item=>
          <Fact key={item.dimension} label={ratingLabels[item.dimension] ? l(ratingLabels[item.dimension]) : item.dimension}>
            <bdi>{number(item.score)} / 100 · {percent(item.confidence)}</bdi><br/><q dir="auto">{item.quote}</q>
          </Fact>)}</dl>
        <dl className={styles.facts}>{([["aeo","AEO"],["geo","GEO"],["aio","AIO"]] as const).map(([key,label])=>{
          const item=page[key];
          return item && <Fact key={key} label={label}><bdi>{number(item.score)} / 100 · {percent(item.confidence)}</bdi><br/><q dir="auto">{item.quote}</q></Fact>;
        })}</dl>
      </li>)}</ul>
    </div>
  </details>;
}

function Overview({ report, previous, issuesHref, format, visibilityUrl, actions }: { actions?: ReactNode; report: AuditV2Report; previous?: AuditV2Report; issuesHref: string; visibilityUrl?: string; format: ReturnType<typeof useReportFormat> }) {
  const { l, number, score, percent, date } = format;
  const comparison = previous && compareAuditV2Scores(report, previous);
  const breakdown = [
    { key: 'web', title: l(['Website and SEO', 'الموقع وتحسين البحث']), items: report.categories.filter(entry => !aiCategories.has(entry.category)) },
    { key: 'ai', title: l(showAiVisibility ? ['Answers and AI visibility readiness', 'الجاهزية للإجابات والظهور في الذكاء الاصطناعي'] : ['Answer and content readiness', 'جاهزية المحتوى والإجابات']), items: report.categories.filter(entry => aiCategories.has(entry.category)) },
  ];
  const deductions = useMemo(() => explainAuditV2Score(report), [report]);
  const deductionsFor = (category: AuditV2Category) => deductions?.filter(item => item.check.category === category) ?? null;
  const topDeductions = deductions?.filter(item => item.check.category !== 'aio').slice(0, 3) ?? [];
  const findings = report.checks.filter(check => check.status === 'observed' || check.status === 'needs_review');
  const severityCounts = Object.keys(severity).map(key => [key as AuditV2Check['severity'], findings.filter(check => check.severity === key).length] as const);
  const statusCounts = Object.keys(status).map(key => [key as AuditV2Check['status'], report.checks.filter(check => check.status === key).length] as const);

  return (
    <>
      <div className={styles.summaryGrid}>
        <section className={styles.hero}>
          <div className={styles.heroMain}>
            <span className={styles.heroIcon}><ChartBar size={20} aria-hidden="true" /></span>
            <div>
              <p className={styles.heroLabel}>{l(['Audit overview', 'نظرة عامة على التدقيق'])}</p>
              <h2>{l(['Overall audit score', 'درجة التدقيق العامة'])}</h2>
            </div>
          </div>
          <div className={styles.heroValue}>
            {report.overall.score !== null ? <Score value={report.overall.score} format={score} total={number(100)} /> : <span className={styles.emptyScore} aria-hidden="true">—</span>}
            <span className={styles.tag} data-state={report.overall.state}>{l(state[report.overall.state])}</span>
          </div>
          <div className={styles.scoreTrack} aria-hidden="true">
            {report.overall.score !== null && <span style={{ inlineSize: `${Math.max(0, Math.min(100, report.overall.score))}%` }} />}
          </div>
          <p className={styles.heroCaption}>{report.overall.state === 'provisional'
            ? l(['Partial evidence. Treat this score as provisional.', 'الأدلة جزئية، لذلك الدرجة مؤقتة.'])
            : l(['Based on the evidence collected in this scan.', 'استنادًا إلى الأدلة التي جمعها هذا الفحص.'])}</p>
          <dl className={styles.heroStats}>
            <Fact label={l(['Pages analyzed', 'صفحات محلّلة'])}>{number(report.crawl.analyzed)}</Fact>
            <Fact label={l(['Scoring weight covered', 'وزن الأقسام المقاسة'])}>{percent(report.overall.availableWeight / 100)}</Fact>
            <Fact label={l(['Scan date', 'تاريخ الفحص'])}>{date(report.measuredAt)}</Fact>
          </dl>
        </section>
        <section className={`panel ${styles.card} ${styles.attentionCard}`}>
          <div className={styles.categoryHeader}>
            <span className={styles.iconBadge}><ListChecks size={19} aria-hidden="true" /></span>
            <h2>{l(['What needs attention', 'ما الذي يحتاج انتباهًا'])}</h2>
          </div>
          <dl className={styles.attentionStats}>
            <Fact label={l(['Findings to review', 'نتائج للمراجعة'])}>{number(findings.length)}</Fact>
            <Fact label={l(['Critical or high', 'حرجة أو مرتفعة'])}>{number(findings.filter(item => item.severity === 'critical' || item.severity === 'high').length)}</Fact>
          </dl>
          {topDeductions.length > 0 && <div className={styles.stack}>
            <h3>{l(['Biggest section deductions', 'أكبر خصومات على درجات الأقسام'])}</h3>
            <ul className={styles.deductionList}>{topDeductions.map(({check, penalty}) => (
              <li key={check.rootCauseGroup ?? check.dedupeKey}>
                <span dir="auto">{check.title}</span>
                <bdi>{deductionLabel(penalty, number, l)}</bdi>
                <small className="muted">{l(categories[check.category])}{check.status === 'needs_review' && <> · {l(status.needs_review)}</>}</small>
              </li>
            ))}</ul>
            <p className="muted">{l(['Points are shown for the section, not promised gains in the overall score.', 'النقاط تخص القسم، ومش وعد بزيادة الدرجة العامة.'])}</p>
          </div>}
          <a className={styles.reportAction} href={issuesHref}>
            {l(['View findings', 'عرض النتائج'])}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </section>
      </div>
      {actions}
      {showAiVisibility && visibilityUrl && <AuditAiVisibility url={visibilityUrl} report={report} />}
      {previous && comparison && <section className={`panel ${styles.card}`}>
        <h3>{l(['Comparison with previous scan', 'مقارنة مع الفحص السابق'])}</h3>
        <dl className={styles.facts}>
          <Fact label={l(['Previous audit', 'التدقيق السابق'])}>{date(previous.measuredAt)}</Fact>
          {'delta' in comparison && <Fact label={l(['Score change', 'تغيّر الدرجة'])}>
            <bdi>{comparison.delta > 0 ? '+' : ''}{number(comparison.delta)}</bdi>
          </Fact>}
        </dl>
        {'reason' in comparison && <p className={styles.note}>{l(({
          rules: ['No score comparison: the scoring rules changed.', 'لا يمكن مقارنة الدرجات: قواعد التقييم تغيّرت.'],
          sample: ['No score comparison: the page sample changed or is missing.', 'لا يمكن مقارنة الدرجات: عينة الصفحات تغيّرت أو غير متوفرة.'],
          coverage: ['No score comparison: coverage or measurement sources differ or are incomplete.', 'لا يمكن مقارنة الدرجات: التغطية أو مصادر القياس مختلفة أو غير مكتملة.'],
        } satisfies Record<'rules' | 'sample' | 'coverage', Copy>)[comparison.reason])}</p>}
      </section>}
      <section className={styles.stack}>
        <div className={styles.sectionHeader}>
          <h2>{l(['Audit breakdown', 'أقسام الفحص'])}</h2>
          <p className="muted">{l(['Open a section for its coverage and measurement source.', 'افتح أي قسم لرؤية التغطية ومصدر القياس.'])}</p>
        </div>
        {breakdown.filter(group => group.items.length > 0).map(group => (
          <div className={styles.categorySection} key={group.key}>
            <h3>{group.title}</h3>
            <div className={styles.categoryGrid} data-family={group.key}>
              {group.items.map(entry => <CategoryCard key={entry.category} entry={entry} report={report} format={format} deductions={deductionsFor(entry.category)} />)}
            </div>
          </div>
        ))}
      </section>
      {report.aeoCoverage && <section className={`panel ${styles.card}`}>
        <h3>{l(["AEO question coverage","تغطية أسئلة AEO"])}</h3>
        {report.aeoCoverage.candidates ? <dl className={styles.facts}>
          <Fact label={l(["Question candidates","الأسئلة المرشحة"])}>{number(report.aeoCoverage.candidates)}</Fact>
          <Fact label={l(["Pages with candidates","الصفحات التي فيها أسئلة مرشحة"])}>{number(report.aeoCoverage.questionPages)}</Fact>
          <Fact label={l(["Candidates without a nearby answer","الأسئلة بدون إجابة قريبة"])}>{number(report.aeoCoverage.missingNearby)}</Fact>
          <Fact label={l(["Possibly vague nearby answers","إجابات قريبة قد تكون مبهمة"])}>{number(report.aeoCoverage.vagueCandidates)}</Fact>
          <Fact label={l(["Answers rated by the model","الإجابات التي قيّمها النموذج"])}>{number(report.aeoCoverage.rated)}</Fact>
          {report.aeoCoverage.rated > 0 && <>
            <Fact label={l(["Strong / moderate / weak","قوية / متوسطة / ضعيفة"])}><bdi>{number(report.aeoCoverage.good)} / {number(report.aeoCoverage.moderate)} / {number(report.aeoCoverage.weak)}</bdi></Fact>
            <Fact label={l(["Semantic sample coverage","تغطية العينة الدلالية"])}>{percent(Math.min(1, report.aeoCoverage.rated / report.aeoCoverage.candidates))}</Fact>
          </>}
        </dl> : <p className="muted">{l(["Not enough question data","بيانات الأسئلة غير كافية"])}</p>}
      </section>}
      {!!report.assessments?.length && <SemanticAssessments assessments={report.assessments} format={format} />}
      <div className={styles.supportGrid}>
        <CrawlCard crawl={report.crawl} format={format} />
        <section className={`panel ${styles.card}`}>
          <h3>{l(['Issues and check results', 'المشكلات ونتائج الفحوص'])}</h3>
          <h4>{l(['Issues by severity', 'المشكلات حسب الشدة'])}</h4>
          <dl className={styles.facts}>
            {severityCounts.map(([key, count]) => <Fact key={key} label={l(severity[key])}>{number(count)}</Fact>)}
          </dl>
          <h4>{l(['Checks by status', 'الفحوص حسب الحالة'])}</h4>
          <dl className={styles.facts}>
            {statusCounts.map(([key, count]) => <Fact key={key} label={l(status[key])}>{number(count)}</Fact>)}
          </dl>
        </section>
      </div>
      <section className={styles.stack}>
        <h3>{l(['Search visibility', 'الظهور في نتائج البحث'])}</h3>
        <p className="muted">{l([
          'These observations describe the measured sample at the recorded time. Counts can vary with the query set, market, device and source. The overall audit score uses the readiness and quality sections above.',
          'تصف هذه المشاهدات العينة المقاسة في الوقت المسجّل. قد تختلف الأعداد باختلاف الاستعلامات والسوق والجهاز والمصدر. تستخدم الدرجة العامة أقسام الجاهزية والجودة أعلاه.',
        ])}</p>
        <div className={styles.grid}>
          <VisibilityCard title={l(['Organic search visibility', 'الظهور في البحث العضوي'])} metric={report.visibility.organic} l={l} number={number} date={date} />
          {showAiVisibility && <VisibilityCard title={l(['AI citation visibility', 'الظهور في استشهادات الذكاء الاصطناعي'])} metric={report.visibility.ai} l={l} number={number} date={date} />}
        </div>
        {showAiVisibility && report.visibility.citationRates && <section className={`panel ${styles.card}`}>
          <h4>{l(["Citation rates in observed query results","نسب الاستشهاد في نتائج الاستعلامات المرصودة"])}</h4>
          <dl className={styles.facts}>
            <Fact label={l(["Queries citing the site domain","استعلامات تستشهد بنطاق الموقع"])}>{percent(report.visibility.citationRates.citedDomain / report.visibility.citationRates.tested)}</Fact>
            <Fact label={l(["Queries citing an audited page","استعلامات تستشهد بصفحة مفحوصة"])}>{percent(report.visibility.citationRates.citedAuditedPage / report.visibility.citationRates.tested)}</Fact>
            <Fact label={l(["Share of observed citations","حصة الاستشهادات المرصودة"])}>{report.visibility.citationRates.citations
              ? percent(report.visibility.citationRates.siteCitations / report.visibility.citationRates.citations) : l(unavailable)}</Fact>
          </dl>
        </section>}
        {showAiVisibility && !!report.visibility.aiQueries?.length && <QueryDetails queries={report.visibility.aiQueries} format={format} />}
      </section>
      <Methodology report={report} format={format} />
    </>
  );
}

function confidenceBand(value: number) {
  if (value >= 0.8) return 'high';
  return value >= 0.6 ? 'medium' : 'low';
}

type Rescan = { origin: string; openSettings: (urls: string[]) => void };

function CheckDetails({ check, format, rescan }: { check: AuditV2Check; format: ReturnType<typeof useReportFormat>; rescan?: Rescan }) {
  const { l, number, percent } = format;
  const affectedUrls = [...new Set(check.affectedUrls)];
  const eligibleCount = new Set(check.eligibleUrls).size;
  const scanUrls = rescan && (check.status === 'observed' || check.status === 'needs_review')
    ? [...new Set(affectedUrls.flatMap(value => {
      // The existing dialog parses CSV, so a literal comma could truncate a bare URL.
      if (!/^https:\/\//i.test(value) || /[,\r\n]/.test(value)) return [];
      const url = normalizeScanUrl(value, rescan.origin);
      return url ? [url] : [];
    }))].slice(0, maxImportedUrls)
    : [];
  return (
    <details className={`panel ${styles.disclosure} ${styles.issueDisclosure}`}>
      <summary>
        <div className={styles.checkTitle}>
          <span className={styles.issueIndicator} data-severity={check.severity} aria-hidden="true" />
          <div>
            <h4 dir="auto">{check.title}</h4>
            <p className="muted"><bdi>{check.ruleId}</bdi></p>
          </div>
          <div className={styles.tags}>
            <span className={`badge ${check.severity} ${styles.tag}`}>{l(severity[check.severity])}</span>
            <span className={styles.tag}>{l(status[check.status])}</span>
            <span className={styles.tag}>{l(scope[check.scope])}</span>
            <span className={styles.tag}>{number(affectedUrls.length)} {l(['affected URLs', 'من الروابط المتأثرة'])}</span>
          </div>
        </div>
      </summary>
      <div className={styles.detailBody}>
        {check.description && <p dir="auto">{check.description}</p>}
        <dl className={styles.facts}>
          <Fact label={l(['Potential impact', 'الأثر المحتمل'])}>{l(impact[check.impact])}</Fact>
          <Fact label={l(confidenceLabel)}>{l(confidence[confidenceBand(check.confidence)])} <bdi>({percent(check.confidence)})</bdi></Fact>
          <Fact label={l(['Estimated effort', 'الجهد المقدّر'])}>{l(effort[check.estimatedEffort])}</Fact>
          <Fact label={l(['Eligible URLs', 'الروابط المؤهلة'])}>{number(eligibleCount)}</Fact>
          <Fact label={l(sourceLabel)}>{check.source ? <bdi>{check.source}</bdi> : l(unknownSource)}</Fact>
          <Fact label={l(['Rule version', 'إصدار القاعدة'])}><bdi>{check.ruleVersion}</bdi></Fact>
        </dl>
        {check.recommendation && <div className={styles.stack}>
          <h4>{l(['Recommendation', 'التوصية'])}</h4>
          <p dir="auto">{check.recommendation}</p>
        </div>}
        {check.evidence.length > 0 && <div className={styles.stack}>
          <h4>{l(['Evidence', 'الدليل'])}</h4>
          <ul className={styles.evidence}>
            {check.evidence.map(({ url, selector, observedValue, expectedValue, excerpt }, index) => (
              <li key={index}>
                <dl className={styles.facts}>
                  {url && <Fact label={l(['Page or source', 'الصفحة أو المصدر'])}><ReportLink value={url} /></Fact>}
                  {selector && <Fact label={l(['Element selector', 'محدِّد العنصر'])}><code dir="ltr">{selector}</code></Fact>}
                  {observedValue !== undefined && <Fact label={l(['Observed value', 'القيمة المرصودة'])}><bdi>{observedValue || l(['Empty', 'فارغة'])}</bdi></Fact>}
                  {expectedValue !== undefined && <Fact label={l(['Expected value', 'القيمة المتوقعة'])}><bdi>{expectedValue || l(['Empty', 'فارغة'])}</bdi></Fact>}
                  {excerpt && <Fact label={l(['Excerpt', 'المقتطف'])}><bdi>{excerpt}</bdi></Fact>}
                </dl>
              </li>
            ))}
          </ul>
        </div>}
        {affectedUrls.length > 0 && <div className={styles.stack}>
          <h4>{l(['Affected URLs', 'الروابط المتأثرة'])}</h4>
          <ul className={styles.list}>{affectedUrls.map(url => <li key={url}><ReportLink value={url} /></li>)}</ul>
          {rescan && scanUrls.length > 0 && <div className={styles.stack}>
            <button type="button" className="btn" onClick={() => rescan.openSettings(scanUrls)}>
              {l(['Rescan affected URLs', 'أعد فحص الروابط المتأثرة'])}
            </button>
            <p className="muted">{l([
              `Open scan settings with ${number(scanUrls.length)} of ${number(affectedUrls.length)} affected URLs. This runs a new scan, not just this check.`,
              `افتح إعدادات الفحص مع ${number(scanUrls.length)} من ${number(affectedUrls.length)} رابط متأثر. هذا فحص جديد، مش بس هذا الفحص الفرعي.`,
            ])}</p>
          </div>}
        </div>}
      </div>
    </details>
  );
}

function Issues({ report, promptHref, format, rescan }: { report: AuditV2Report; promptHref: string; format: ReturnType<typeof useReportFormat>; rescan?: Rescan }) {
  const { l, number } = format;
  const filterId = useId();
  const [filters, setFilters] = useState(initialFilters);
  const isFinding = (check: AuditV2Check) => check.status === 'observed' || check.status === 'needs_review';
  const findingCount = report.checks.filter(isFinding).length;
  const [onlyFindings, setOnlyFindings] = useState(findingCount > 0);
  const fields = [
    { key: 'category', label: l(['Category', 'القسم']), options: categories },
    { key: 'severity', label: l(['Severity', 'الشدة']), options: severity },
    { key: 'status', label: l(['Status', 'الحالة']), options: status },
    { key: 'scope', label: l(['Scope', 'النطاق']), options: scope },
    { key: 'confidence', label: l(confidenceLabel), options: confidence },
  ] as const;
  const ruleQuery = filters.rule.trim().toLowerCase();
  const urlQuery = filters.url.trim().toLowerCase();
  const scopeChecks = onlyFindings ? report.checks.filter(isFinding) : report.checks;
  const checks = scopeChecks.filter(check =>
    (!filters.category || filters.category === check.category) &&
    (!filters.severity || filters.severity === check.severity) &&
    (!filters.status || filters.status === check.status) &&
    (!filters.scope || filters.scope === check.scope) &&
    (!filters.confidence || filters.confidence === confidenceBand(check.confidence)) &&
    (!ruleQuery || check.ruleId.toLowerCase().includes(ruleQuery)) &&
    (!urlQuery || check.affectedUrls.some(url => url.toLowerCase().includes(urlQuery)))
  );

  const checksByCategory = new Map<AuditV2Category, AuditV2Check[]>();
  for (const check of checks) {
    const group = checksByCategory.get(check.category);
    if (group) group.push(check);
    else checksByCategory.set(check.category, [check]);
  }

  return (
    <>
      <section className={`panel ${styles.card}`}>
        <div className={styles.issuesHeader}>
          <div><h2>{l(['Issues and check results', 'المشكلات ونتائج الفحوص'])}</h2>
            <p className="muted">{l(['Open a finding to see its evidence and recommended fix.', 'افتح النتيجة لرؤية الأدلة والإصلاح المقترح.'])}</p></div>
          {findingCount > 0 && <a className={styles.reportAction} href={promptHref}>
            {l(['Open full repair brief', 'فتح برومبت الإصلاح الكامل'])}<ArrowUpRight size={16} aria-hidden="true" />
          </a>}
        </div>
        <div className={styles.issueModes} role="group" aria-label={l(['Result type', 'نوع النتائج'])}>
          <button type="button" aria-pressed={onlyFindings} onClick={() => { setOnlyFindings(true); setFilters(initialFilters); }}>
            {l(['Needs attention', 'تحتاج انتباهًا'])} <bdi>{number(findingCount)}</bdi>
          </button>
          <button type="button" aria-pressed={!onlyFindings} onClick={() => { setOnlyFindings(false); setFilters(initialFilters); }}>
            {l(['All checks', 'كل الفحوص'])} <bdi>{number(report.checks.length)}</bdi>
          </button>
        </div>
        <details className={styles.miniDetails}>
          <summary>{l(['Filter results', 'تصفية النتائج'])}</summary>
        <div className={styles.filters}>
          {fields.map(({ key, label, options }) => (
            <div className={styles.field} key={key}>
              <label htmlFor={`${filterId}-${key}`}>{label}</label>
              <select id={`${filterId}-${key}`} value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
                <option value="">{l(['All', 'الكل'])}</option>
                {Object.entries(options).map(([value, label]) => <option key={value} value={value}>{l(label)}</option>)}
              </select>
            </div>
          ))}
          <div className={styles.field}>
            <label htmlFor={`${filterId}-url`}>{l(['Affected URL', 'الرابط المتأثر'])}</label>
            <input id={`${filterId}-url`} type="search" dir="auto" value={filters.url} onChange={event => setFilters({ ...filters, url: event.target.value })} />
          </div>
          <div className={styles.field}>
            <label htmlFor={`${filterId}-rule`}>{l(['Rule ID', 'معرّف القاعدة'])}</label>
            <input id={`${filterId}-rule`} type="search" dir="ltr" value={filters.rule} onChange={event => setFilters({ ...filters, rule: event.target.value })} />
          </div>
        </div>
        </details>
        <div className={styles.filterFooter}>
          <p className="muted" role="status">{l([
            `${number(checks.length)} of ${number(scopeChecks.length)} checks`,
            `${number(checks.length)} من أصل ${number(scopeChecks.length)} من الفحوص`,
          ])}</p>
          <button type="button" className={styles.reset} disabled={Object.values(filters).every(value => !value)} onClick={() => setFilters(initialFilters)}>
            {l(['Clear filters', 'مسح عوامل التصفية'])}
          </button>
        </div>
      </section>
      {checks.length > 0 ? (Object.keys(categories) as AuditV2Category[]).map(category => {
        const group = checksByCategory.get(category);
        if (!group?.length) return null;
        const Icon = categoryIcons[category];
        const entry = report.categories.find(item => item.category === category);
        const heading = `${filterId}-group-${category}`;
        return (
          <section key={category} aria-labelledby={heading} className={styles.issueGroup} data-family={aiCategories.has(category) ? "ai" : "web"}>
            <header className={styles.issueGroupHeader}>
              <div className={styles.categoryHeader}>
                <span className={styles.iconBadge}><Icon size={19} aria-hidden="true" /></span>
                <h3 id={heading}>{l(categories[category])}</h3>
              </div>
              <div className={styles.tags}>
                <span className={styles.tag}><bdi>{number(group.length)}</bdi> {l(['shown', 'معروضة'])}</span>
                {entry && entry.score !== null && <Score value={entry.score} format={format.score} total={number(100)} />}
              </div>
            </header>
            {group.map(check => (
              <CheckDetails key={JSON.stringify([check.ruleId, check.status, check.scope, check.dedupeKey, check.ruleVersion])} check={check} format={format} rescan={rescan} />
            ))}
          </section>
        );
      }) : <p className={`panel ${styles.card}`}>{report.checks.length === 0
        ? l(['No checks were recorded for this audit.', 'لم تُسجَّل فحوص لهذا التدقيق.'])
        : l(['No checks match these filters.', 'لا توجد فحوص تطابق عوامل التصفية.'])}</p>}
    </>
  );
}

export function AuditV2ReportPanel({ report, previous, issuesHref, promptHref, view, rescan, visibilityUrl, partial, auditId, pageComparison, verification }: { auditId?: string; verification?:{audit:Audit;history:readonly Audit[]}; pageComparison?: ReturnPageComparison; partial?: boolean; visibilityUrl?: string; report: AuditV2Report; previous?: AuditV2Report; issuesHref: string; promptHref: string; view: 'overview' | 'issues'; rescan?: Rescan }) {
  const format = useReportFormat();
  return (
    <div className={styles.report} dir={format.direction}>
      {partial && <p role="status" className={`panel ${styles.card}`}>{format.l([
        'Partial report. Only evidence saved before the scan stopped is shown. Do not use it as a completed baseline.',
        'تقرير جزئي. يظهر فقط الدليل المحفوظ قبل توقف الفحص. ما تستخدمه كمرجع لفحص مكتمل.',
      ])}</p>}
      {view === 'overview' ? <Overview report={report} previous={previous} issuesHref={issuesHref} format={format} visibilityUrl={visibilityUrl}
        actions={!partial && rescan && auditId ? <AuditActions auditId={auditId} report={report} previous={previous} issuesHref={issuesHref} rescan={rescan} pageComparison={pageComparison??null} verification={verification} /> : undefined} /> : <Issues report={report} promptHref={promptHref} format={format} rescan={rescan} />}
    </div>
  );
}
