"use client";

import { useId, useState, type ReactNode } from 'react';
import styles from '@/app/audit-v2.module.css';
import { useUiLanguage } from '@/components/ui-language';
import { compareAuditV2Scores } from '@/lib/audit-v2-comparison';
import type { AuditV2Category, AuditV2Check, AuditV2Report } from '@/lib/audit-v2';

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

const baselineCategories: Record<string, Copy> = {
  ...categories,
  SEO: ['SEO', 'تحسين محركات البحث'],
  'GEO readiness': categories.geo,
  AEO: ['AEO', 'تحسين الظهور في محركات الإجابة (AEO)'],
  AIO: ['AIO', 'AIO'],
  Performance: ['Performance', 'الأداء'],
  Accessibility: ['Accessibility', 'إمكانية الوصول'],
  Technical: ['Technical', 'الفحص التقني'],
};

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
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

  function formatDate(value: string | null) {
    const parsed = value ? new Date(value) : null;
    if (!parsed || !Number.isFinite(parsed.getTime())) return l(unavailable);
    return <time dateTime={value ?? undefined}>{date.format(parsed)} <bdi>UTC</bdi></time>;
  }

  return { l, number: number.format, percent: percent.format, date: formatDate, direction: language === 'ar' ? 'rtl' as const : 'ltr' as const };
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

function Score({ value, format }: { value: number; format: FormatNumber }) {
  return <bdi className={styles.score}>{format(value)} <small>/ {format(100)}</small></bdi>;
}

function CategoryCard({ entry, format }: {
  entry: AuditV2Report['categories'][number];
  format: ReturnType<typeof useReportFormat>;
}) {
  const { l, number, percent } = format;
  return (
    <article className={`panel ${styles.card}`}>
      <h3>{l(categories[entry.category])}</h3>
      <div className={styles.scoreLine}>
        {entry.score !== null && <Score value={entry.score} format={number} />}
        <span className={styles.tag} data-state={entry.state}>{l(state[entry.state])}</span>
      </div>
      {entry.category === 'aio' && <p className="muted">{l(['This independent score covers how the site attributes and supports claims in its own content.', 'تقيّم هذه الدرجة المستقلة طريقة إسناد الادعاءات وتوثيقها داخل محتوى الموقع.'])}</p>}
      <dl className={styles.facts}>
        <Fact label={l(coverageLabel)}>{entry.coverage === null ? l(unknown) : percent(entry.coverage)}</Fact>
        <Fact label={l(confidenceLabel)}>{entry.confidence === null ? l(unavailable) : l(confidence[entry.confidence])}</Fact>
        <Fact label={l(['Eligible pages', 'الصفحات المؤهلة'])}>{number(entry.eligiblePages)}</Fact>
        <Fact label={l(['Affected pages', 'الصفحات المتأثرة'])}>
          {number(entry.affectedPages)}
          {entry.eligiblePages > 0 && <> <bdi>({percent(entry.affectedPages / entry.eligiblePages)})</bdi></>}
        </Fact>
        <Fact label={l(['Issues affecting the score', 'المشكلات المؤثرة في الدرجة'])}>{number(entry.impactingIssues)}</Fact>
        <Fact label={l(sourceLabel)}>{entry.source ? <bdi>{entry.source}</bdi> : l(unknownSource)}</Fact>
      </dl>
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
        <Fact label={l(['Site coverage', 'تغطية الموقع'])}>{crawl.coverage === null ? l(unknown) : percent(crawl.coverage)}</Fact>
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
      {crawl.inventoryLimited && <p className={styles.note}>{l([
        'The crawl recorded a limited inventory of discovered URLs.',
        'سجّل الزحف قائمة محدودة من الروابط المكتشفة.',
      ])}</p>}
      {(crawl.end === 'page_limit' || crawl.end === 'time_limit') && <p className={styles.note}>{l([
        'The crawl ended before all queued URLs were checked.',
        'انتهى الزحف قبل فحص كل الروابط في القائمة.',
      ])}</p>}
      {(crawl.skipped.length > 0 || excluded.length > 0) && (
        <div className={styles.stack}>
          <h4>{l(['Skipped and excluded URLs', 'الروابط المتخطاة والمستبعدة'])}</h4>
          <ul className={styles.list}>
            {crawl.skipped.map(({ reason, count, examples }) => (
              <li key={reason}>
                {reasonLabel(reason)} · {number(count)}
                {examples.length > 0 && <ul className={styles.list}>{examples.map(url => <li key={url}><ReportLink value={url} /></li>)}</ul>}
              </li>
            ))}
            {excluded.map(([reason, count]) => <li key={`excluded-${reason}`}>{reasonLabel(reason)} · {number(count)}</li>)}
          </ul>
        </div>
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
                  <Score value={report.performance.accessibility} format={number} />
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

function Overview({ report, previous, format }: { report: AuditV2Report; previous?: AuditV2Report; format: ReturnType<typeof useReportFormat> }) {
  const { l, number, percent, date } = format;
  const comparison = previous && compareAuditV2Scores(report, previous);
  const aio = report.categories.find(entry => entry.category === 'aio');
  const findings = report.checks.filter(check => check.status === 'observed' || check.status === 'needs_review');
  const severityCounts = Object.keys(severity).map(key => [key as AuditV2Check['severity'], findings.filter(check => check.severity === key).length] as const);
  const statusCounts = Object.keys(status).map(key => [key as AuditV2Check['status'], report.checks.filter(check => check.status === key).length] as const);

  return (
    <>
      <section className={`panel ${styles.card} ${styles.hero}`}>
        <div>
          <h2>{l(['Overall audit score', 'درجة التدقيق العامة'])}</h2>
          <div className={styles.scoreLine}>
            {report.overall.score !== null && <Score value={report.overall.score} format={number} />}
            <span className={styles.tag} data-state={report.overall.state}>{l(state[report.overall.state])}</span>
          </div>
        </div>
        <dl className={styles.facts}>
          <Fact label={l(['Section weight available', 'وزن الأقسام المتاحة'])}>{percent(report.overall.availableWeight / 100)}</Fact>
          <Fact label={l(['Audit time', 'وقت التدقيق'])}>{date(report.measuredAt)}</Fact>
        </dl>
      </section>
      {report.overall.state === 'provisional' && <p className={styles.note}>{l([
        'This audit has partial coverage or incomplete checks. Review the coverage and confidence for each section before comparing scores.',
        'يتضمن هذا التدقيق تغطية جزئية أو فحوصًا غير مكتملة. راجع التغطية والثقة لكل قسم قبل مقارنة الدرجات.',
      ])}</p>}
      {previous && comparison && <section className={`panel ${styles.card}`}>
        <h3>{l(['Comparison with previous Audit v2', 'مقارنة مع التدقيق السابق v2'])}</h3>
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
      <div className={styles.grid}>
        {report.categories.filter(entry => entry.category !== 'aio').map(entry => (
          <CategoryCard key={entry.category} entry={entry} format={format} />
        ))}
      </div>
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
      {aio && <CategoryCard entry={aio} format={format} />}
      {!!report.assessments?.length && <SemanticAssessments assessments={report.assessments} format={format} />}
      <div className={styles.grid}>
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
          <VisibilityCard title={l(['AI citation visibility', 'الظهور في استشهادات الذكاء الاصطناعي'])} metric={report.visibility.ai} l={l} number={number} date={date} />
        </div>
        {report.visibility.citationRates && <section className={`panel ${styles.card}`}>
          <h4>{l(["Citation rates in observed query results","نسب الاستشهاد في نتائج الاستعلامات المرصودة"])}</h4>
          <dl className={styles.facts}>
            <Fact label={l(["Queries citing the site domain","استعلامات تستشهد بنطاق الموقع"])}>{percent(report.visibility.citationRates.citedDomain / report.visibility.citationRates.tested)}</Fact>
            <Fact label={l(["Queries citing an audited page","استعلامات تستشهد بصفحة مفحوصة"])}>{percent(report.visibility.citationRates.citedAuditedPage / report.visibility.citationRates.tested)}</Fact>
            <Fact label={l(["Share of observed citations","حصة الاستشهادات المرصودة"])}>{report.visibility.citationRates.citations
              ? percent(report.visibility.citationRates.siteCitations / report.visibility.citationRates.citations) : l(unavailable)}</Fact>
          </dl>
        </section>}
        {!!report.visibility.aiQueries?.length && <QueryDetails queries={report.visibility.aiQueries} format={format} />}
      </section>
      <section className={`panel ${styles.card}`}>
        <h3>{l(['Audit v1 baseline', 'الدرجات المرجعية من الإصدار الأول'])}</h3>
        <p className="muted">{l([
          'The baseline uses the v1 scoring methodology. Compare scores within the same audit version to assess changes over time.',
          'تستخدم الدرجات المرجعية منهجية الإصدار الأول. لمتابعة التغيّر عبر الزمن، قارن درجات التقارير من الإصدار نفسه.',
        ])}</p>
        <dl className={styles.facts}>
          <Fact label={l(['Overall', 'الدرجة العامة'])}>{report.baseline.score === null ? l(unavailable) : <Score value={report.baseline.score} format={number} />}</Fact>
          {report.baseline.scores.map(({ category, value }) => <Fact key={category} label={Object.hasOwn(baselineCategories, category) ? l(baselineCategories[category]) : category}>
            {value === null ? l(unavailable) : <Score value={value} format={number} />}
          </Fact>)}
          {report.previousAuditId && <Fact label={l(['Previous audit ID', 'معرّف التدقيق السابق'])}><bdi>{report.previousAuditId}</bdi></Fact>}
        </dl>
      </section>
      <Methodology report={report} format={format} />
    </>
  );
}

function confidenceBand(value: number) {
  if (value >= 0.8) return 'high';
  return value >= 0.6 ? 'medium' : 'low';
}

function CheckDetails({ check, format }: { check: AuditV2Check; format: ReturnType<typeof useReportFormat> }) {
  const { l, number, percent } = format;
  const affectedUrls = [...new Set(check.affectedUrls)];
  const eligibleCount = new Set(check.eligibleUrls).size;
  return (
    <details className={`panel ${styles.disclosure}`}>
      <summary>
        <div className={styles.checkTitle}>
          <div>
            <h3 dir="auto">{check.title}</h3>
            <p className="muted">{l(categories[check.category])} · <bdi>{check.ruleId}</bdi></p>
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
        </div>}
      </div>
    </details>
  );
}

function Issues({ report, format }: { report: AuditV2Report; format: ReturnType<typeof useReportFormat> }) {
  const { l, number } = format;
  const filterId = useId();
  const [filters, setFilters] = useState(initialFilters);
  const fields = [
    { key: 'category', label: l(['Category', 'القسم']), options: categories },
    { key: 'severity', label: l(['Severity', 'الشدة']), options: severity },
    { key: 'status', label: l(['Status', 'الحالة']), options: status },
    { key: 'scope', label: l(['Scope', 'النطاق']), options: scope },
    { key: 'confidence', label: l(confidenceLabel), options: confidence },
  ] as const;
  const ruleQuery = filters.rule.trim().toLowerCase();
  const urlQuery = filters.url.trim().toLowerCase();
  const checks = report.checks.filter(check =>
    (!filters.category || filters.category === check.category) &&
    (!filters.severity || filters.severity === check.severity) &&
    (!filters.status || filters.status === check.status) &&
    (!filters.scope || filters.scope === check.scope) &&
    (!filters.confidence || filters.confidence === confidenceBand(check.confidence)) &&
    (!ruleQuery || check.ruleId.toLowerCase().includes(ruleQuery)) &&
    (!urlQuery || check.affectedUrls.some(url => url.toLowerCase().includes(urlQuery)))
  );

  return (
    <>
      <section className={`panel ${styles.card}`}>
        <h2>{l(['Issues and check results', 'المشكلات ونتائج الفحوص'])}</h2>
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
        <div className={styles.filterFooter}>
          <p className="muted" role="status">{l([
            `${number(checks.length)} of ${number(report.checks.length)} checks`,
            `${number(checks.length)} من أصل ${number(report.checks.length)} من الفحوص`,
          ])}</p>
          <button type="button" className={styles.reset} disabled={Object.values(filters).every(value => !value)} onClick={() => setFilters(initialFilters)}>
            {l(['Clear filters', 'مسح عوامل التصفية'])}
          </button>
        </div>
      </section>
      {checks.length > 0 ? checks.map(check => (
        <CheckDetails key={JSON.stringify([check.category, check.ruleId, check.status, check.scope, check.dedupeKey, check.ruleVersion])} check={check} format={format} />
      )) : <p className={`panel ${styles.card}`}>{report.checks.length === 0
        ? l(['No checks were recorded for this audit.', 'لم تُسجَّل فحوص لهذا التدقيق.'])
        : l(['No checks match these filters.', 'لا توجد فحوص تطابق عوامل التصفية.'])}</p>}
    </>
  );
}

export function AuditV2ReportPanel({ report, previous, view }: { report: AuditV2Report; previous?: AuditV2Report; view: 'overview' | 'issues' }) {
  const format = useReportFormat();
  return (
    <div className={styles.report} dir={format.direction}>
      {view === 'overview' ? <Overview report={report} previous={previous} format={format} /> : <Issues report={report} format={format} />}
    </div>
  );
}
