"use client";

import { LinkSimple } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { UiText, useUiLanguage } from "@/components/ui-language";
import {
  BACKLINK_CONCENTRATION_THRESHOLD,
  MAX_BACKLINK_CSV_BYTES,
  MAX_BACKLINK_CSV_ROWS,
  backlinkSite,
  compareBacklinkCompetitor,
  compareBacklinkSnapshots,
  isBacklinkSiteHost,
  parseBacklinkCsv,
  type BacklinkFlag,
  type BacklinkImportError,
  type BacklinkSnapshot,
} from "@/lib/backlink-intelligence";

import { backlinkOpportunityReview, backlinkReviewLimit } from "@/lib/backlink-opportunity-review";

const MAX_COMPETITORS = 3;
const PAGE_SIZE = 15;

const arabic = {
  "Backlink intelligence": "تحليل الروابط الخلفية",
  "Choose backlink exports to see which pages link to your site and how your profile changes between snapshots.": "اختر ملفات تصدير الروابط الخلفية لمعرفة الصفحات التي تشير إلى موقعك وكيف تتغيّر الروابط بين اللقطات.",
  "Files stay in this browser tab without uploads. Selections clear when you leave this view or change projects.": "تبقى الملفات في علامة تبويب المتصفح الحالية دون رفعها. تُمسح الاختيارات عند مغادرة هذه الواجهة أو تغيير المشروع.",
  "Use comparable exports with the same scope and filters. New and lost links are differences between files. This view does not check whether links are live.": "استخدم ملفات تصدير متقاربة في النطاق والفلاتر. الروابط الجديدة والمفقودة هي الفروق بين الملفات. لا تتحقق هذه الواجهة من أن الروابط نشطة.",
  "Choose UTF-8 CSV files with source URL and target URL columns.": "اختر ملفات CSV بترميز UTF-8 تحتوي على عمود لرابط المصدر وآخر لرابط الوجهة.",
  "A valid project URL is required to match backlink targets.": "يلزم عنوان صالح للمشروع لمطابقة وجهات الروابط الخلفية.",
  "Current snapshot": "اللقطة الحالية",
  "Previous snapshot": "اللقطة السابقة",
  "Export source (optional)": "مصدر التصدير (اختياري)",
  "Capture date (optional)": "تاريخ اللقطة (اختياري)",
  "Coverage or filters (optional)": "التغطية أو الفلاتر (اختياري)",
  "Record provenance": "سجّل مصدر اللقطة",
  "Entered by you; not confirmed by SiteRadar. Blank fields are unknown.": "مدخلة منك ولم يتحقق منها SiteRadar. الحقول الفارغة غير معروفة.",
  "Up to three URL pairs from the competitor file": "حتى ثلاثة أزواج روابط من ملف المنافس",
  "Select for opportunity review": "أضف لمراجعة الفرص",
  "Review opportunities": "راجع فرص الروابط",
  "Choose up to 20 domains from the competitor-only snapshot. These are research candidates, not recommendations to contact anyone. The comparison does not check links live.": "اختَر حتى 20 نطاقًا من لقطة المنافس. هاي فرص للدراسة، مش توصيات للتواصل. المقارنة ما بتفحص الروابط مباشرة.",
  "Selected domains": "النطاقات المختارة",
  "I reviewed these examples for editorial relevance and will not use spam, paid links, or automated outreach.": "راجعت الأمثلة من ناحية صلتها بالمحتوى، وما رح أستخدم رسائل مزعجة أو روابط مدفوعة أو تواصل آلي.",
  "Download reviewed shortlist": "نزّل قائمة الفرص المُراجَعة",
  "Choose CSV": "اختر ملف CSV",
  "Replace CSV": "استبدل ملف CSV",
  "Reading CSV…": "تجري قراءة ملف CSV…",
  "Clear snapshot": "امسح اللقطة",
  "Unique backlinks": "الروابط الخلفية الفريدة",
  "Referring domains": "النطاقات المُحيلة",
  "Invalid rows skipped": "الصفوف غير الصالحة التي تم تجاهلها",
  "Other-site targets skipped": "وجهات المواقع الأخرى التي تم تجاهلها",
  "Internal links skipped": "الروابط الداخلية التي تم تجاهلها",
  "Duplicate pairs skipped": "أزواج الروابط المكررة التي تم تجاهلها",
  "Snapshot totals": "إجماليات اللقطات",
  "Metric": "المقياس",
  "Add both snapshots to see new and lost links.": "أضف اللقطتين لعرض الروابط الجديدة والمفقودة.",
  "New links": "الروابط الجديدة",
  "Lost links": "الروابط المفقودة",
  "Backlink details": "تفاصيل الروابط الخلفية",
  "Links to display": "الروابط المراد عرضها",
  "Current links": "الروابط الحالية",
  "Previous links": "الروابط السابقة",
  "Source URL": "رابط المصدر",
  "Target URL": "رابط الوجهة",
  "No links in this view.": "لا توجد روابط في هذه الواجهة.",
  "Domains are grouped by hostname with the www prefix removed. Other subdomains are counted separately.": "تُجمّع النطاقات حسب اسم المضيف بعد حذف بادئة www. وتُحتسب النطاقات الفرعية الأخرى بشكل مستقل.",
  "Flags describe patterns in the current export and are only prompts for review.": "تصف الإشارات أنماطًا في ملف التصدير الحالي وتُستخدم للمراجعة فقط.",
  "Review reasons": "أسباب المراجعة",
  "The source hostname is an IP address.": "اسم مضيف المصدر هو عنوان IP.",
  "No referring domains in the selected exports.": "لا توجد نطاقات مُحيلة في ملفات التصدير المختارة.",
  "Competitor comparisons": "مقارنات المنافسين",
  "Compare your current export with a separate CSV for each competitor.": "قارن ملف التصدير الحالي بملف CSV منفصل لكل منافس.",
  "Add competitor": "أضف منافسًا",
  "Remove competitor": "أزل المنافس",
  "Competitor site": "موقع المنافس",
  "Use site": "استخدم الموقع",
  "Competitor snapshot": "لقطة المنافس",
  "Enter a different site from the project and other competitors.": "أدخل موقعًا مختلفًا عن المشروع والمنافسين الآخرين.",
  "Enter the competitor’s hostname or website URL.": "أدخل اسم مضيف المنافس أو عنوان موقعه.",
  "Add your current project snapshot to compare referring domains.": "أضف لقطة مشروعك الحالية لمقارنة النطاقات المُحيلة.",
  "Shared referring domains": "النطاقات المُحيلة المشتركة",
  "Only in project export": "في ملف تصدير المشروع فقط",
  "Only in competitor export": "في ملف تصدير المنافس فقط",
  "No referring domains appear exclusively in this competitor export.": "لا توجد نطاقات مُحيلة تظهر حصريًا في ملف تصدير هذا المنافس.",
  "Enter a valid website URL or hostname.": "أدخل عنوان موقع أو اسم مضيف صالحًا.",
  "The CSV needs both source URL and target URL columns in its header row.": "يجب أن يتضمن صف العناوين في ملف CSV عمودَي رابط المصدر ورابط الوجهة.",
  "The CSV contains malformed quoting or fields.": "يتضمن ملف CSV علامات اقتباس أو حقولًا غير صالحة.",
  "The CSV has no usable external source and target URL pairs.": "لا يحتوي ملف CSV على أزواج صالحة من روابط المصادر الخارجية والوجهات.",
  "No usable backlinks point to the selected site. Check the file and site.": "لا توجد روابط خلفية صالحة تشير إلى الموقع المحدد. تحقق من الملف والموقع.",
  "Could not read this file as UTF-8 CSV.": "تعذرت قراءة هذا الملف على أنه CSV بترميز UTF-8.",
} as const;

function useBacklinkText() {
  const { language, t } = useUiLanguage();
  return {
    language,
    t: (text: keyof typeof arabic) => language === "ar" ? arabic[text] : t(text),
    number: (value: number) => value.toLocaleString(language),
  };
}

type SnapshotSelection = { id: number; name: string; snapshot: BacklinkSnapshot; source?: string; date?: string; coverage?: string };
type SnapshotLabel = "Current snapshot" | "Previous snapshot" | "Competitor snapshot";
type SelectionError = BacklinkImportError | "readFailed";

const errorMessages = {
  invalidSite: "Enter a valid website URL or hostname.",
  missingColumns: "The CSV needs both source URL and target URL columns in its header row.",
  malformedCsv: "The CSV contains malformed quoting or fields.",
  noUsableRows: "The CSV has no usable external source and target URL pairs.",
  wrongSite: "No usable backlinks point to the selected site. Check the file and site.",
  readFailed: "Could not read this file as UTF-8 CSV.",
} as const;

const discardedRowLabels = {
  invalid: "Invalid rows skipped",
  outsideSite: "Other-site targets skipped",
  internal: "Internal links skipped",
  duplicates: "Duplicate pairs skipped",
} as const;

function SnapshotPicker({ label, site, value, onChange }: {
  label: SnapshotLabel;
  site: string;
  value: SnapshotSelection | undefined;
  onChange: (value: SnapshotSelection | undefined) => void;
}) {
  const { t, language, number } = useBacklinkText();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<SelectionError>();
  const request = useRef(0);

  useEffect(() => () => { request.current++; }, []);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const id = ++request.current;
    setError(undefined);
    if (file.size > MAX_BACKLINK_CSV_BYTES) {
      setError("fileTooLarge");
      return;
    }

    setReading(true);
    try {
      const bytes = await file.arrayBuffer();
      if (id !== request.current) return;
      const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      const result = parseBacklinkCsv(csv, site);
      if (result.ok) onChange({ id, name: file.name, snapshot: result.snapshot });
      else setError(result.error);
    } catch {
      if (id === request.current) setError("readFailed");
    } finally {
      if (id === request.current) setReading(false);
    }
  }

  function errorText(code: SelectionError) {
    if (code === "fileTooLarge") {
      const limit = number(MAX_BACKLINK_CSV_BYTES / 1024 ** 2);
      return language === "ar" ? `الحد الأقصى لحجم الملف ${limit} ميبي بايت.` : `File size limit is ${limit} MiB.`;
    }
    if (code === "tooManyRows") {
      const limit = number(MAX_BACKLINK_CSV_ROWS);
      return language === "ar" ? `الحد الأقصى ${limit} صف بيانات لكل ملف.` : `The limit is ${limit} data rows per file.`;
    }
    return t(errorMessages[code]);
  }

  const action = t(value ? "Replace CSV" : "Choose CSV");
  return (
    <div className="min-w-0 space-y-2 rounded-lg border border-[var(--border)] p-3">
      <h4 className="font-semibold">{t(label)}</h4>
      <div className="flex flex-wrap items-center gap-2">
        <label>
          <input type="file" accept=".csv,text/csv" className="peer sr-only" disabled={reading}
            aria-label={`${t(label)} · ${site} · ${action}`} onChange={selectFile} />
          <span aria-hidden="true" className="btn peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50">
            {action}
          </span>
        </label>
        {value && (
          <button type="button" className="btn" disabled={reading} aria-label={`${t("Clear snapshot")} · ${t(label)} · ${site}`}
            onClick={() => { onChange(undefined); setError(undefined); }}>
            {t("Clear snapshot")}
          </button>
        )}
      </div>
      {value && <details className="space-y-2 text-xs">
        <summary>{t("Record provenance")}</summary>
        <p className="muted">{t("Entered by you; not confirmed by SiteRadar. Blank fields are unknown.")}</p>
        <label className="block">{t("Export source (optional)")}
          <input className="block max-w-full" type="text" value={value.source ?? ""} maxLength={100}
            onChange={(event) => onChange({...value, source:event.target.value})} />
        </label>
        <label className="block">{t("Capture date (optional)")}
          <input className="block max-w-full" type="date" value={value.date ?? ""}
            onChange={(event) => onChange({...value, date:event.target.value})} />
        </label>
        <label className="block">{t("Coverage or filters (optional)")}
          <input className="block max-w-full" type="text" value={value.coverage ?? ""} maxLength={160}
            onChange={(event) => onChange({...value, coverage:event.target.value})} />
        </label>
      </details>}
      <div role="status" className="space-y-1 text-xs">
        {reading && <p>{t("Reading CSV…")}</p>}
        {value && <>
          <p className="font-medium [overflow-wrap:anywhere]"><bdi>{value.name}</bdi></p>
          <p className="muted">{t("Unique backlinks")} {number(value.snapshot.links.length)} · {t("Referring domains")} {number(value.snapshot.domains.length)}</p>
          <ul className="muted">
            {Object.entries(discardedRowLabels).map(([key, text]) => {
              const count = value.snapshot.discarded[key as keyof typeof discardedRowLabels];
              return count > 0 && <li key={key}>{t(text)} {number(count)}</li>;
            })}
          </ul>
        </>}
      </div>
      {error && <p className="form-error" role="alert">{errorText(error)}</p>}
    </div>
  );
}

function BacklinkTable<Row>({ label, columns, rows, empty, renderRow }: {
  label: string;
  columns: string[];
  rows: Row[];
  empty: string;
  renderRow: (row: Row) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const { language, number } = useBacklinkText();
  if (!rows.length) return <p className="muted text-xs">{empty}</p>;

  const last = Math.ceil(rows.length / PAGE_SIZE) - 1;
  const current = Math.min(page, last);
  const start = current * PAGE_SIZE;
  const range = `${number(start + 1)}–${number(Math.min(start + PAGE_SIZE, rows.length))}`;
  return (
    <>
      <div className="table-scroll">
        <table aria-label={label}>
          <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{rows.slice(start, start + PAGE_SIZE).map(renderRow)}</tbody>
        </table>
      </div>
      {last > 0 && <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn" type="button" disabled={!current} onClick={() => setPage(current - 1)}>
          <UiText text="Previous" />
        </button>
        <button className="btn" type="button" disabled={current === last} onClick={() => setPage(current + 1)}>
          <UiText text="Next" />
        </button>
        <span role="status" className="muted text-xs">{range} {language === "ar" ? "من" : "of"} {number(rows.length)}</span>
      </div>}
    </>
  );
}

function ReviewReasons({ flags }: { flags: BacklinkFlag[] }) {
  const { t, language, number } = useBacklinkText();
  const threshold = number(BACKLINK_CONCENTRATION_THRESHOLD);
  const reasons: Record<BacklinkFlag, string> = {
    ipAddress: t("The source hostname is an IP address."),
    linkConcentration: language === "ar" ? `يتضمن الملف ${threshold} رابطًا فريدًا أو أكثر من اسم المضيف هذا.`
      : `This export contains at least ${threshold} unique links from this hostname.`,
  };
  return flags.length ? <ul className="space-y-1">{flags.map((flag) => <li key={flag}>{reasons[flag]}</li>)}</ul> : "—";
}

function ProjectBacklinks({ current, previous }: { current?: BacklinkSnapshot; previous?: BacklinkSnapshot }) {
  const { t, number } = useBacklinkText();
  const { t: shared } = useUiLanguage();
  const { domains, newLinks, lostLinks } = useMemo(() => compareBacklinkSnapshots(current, previous), [current, previous]);
  const [selected, setSelected] = useState<string>();
  const views = [
    { key: "current", label: "Current links", rows: current?.links },
    { key: "previous", label: "Previous links", rows: previous?.links },
    { key: "new", label: "New links", rows: newLinks },
    { key: "lost", label: "Lost links", rows: lostLinks },
  ] as const;
  const active = views.find(({ key, rows }) => key === selected && rows) ?? views.find(({ rows }) => rows);
  if (!active?.rows) return null;

  function count(value: number | undefined) { return value === undefined ? "—" : number(value); }

  return (
    <>
      <section className="space-y-2">
        <h3 className="font-semibold">{t("Snapshot totals")}</h3>
        <div className="table-scroll">
          <table aria-label={t("Snapshot totals")}>
            <thead><tr>
              <th scope="col">{t("Metric")}</th>
              <th scope="col">{t("Current snapshot")}</th>
              <th scope="col">{t("Previous snapshot")}</th>
            </tr></thead>
            <tbody>
              <tr><th scope="row">{t("Unique backlinks")}</th><td>{count(current?.links.length)}</td><td>{count(previous?.links.length)}</td></tr>
              <tr><th scope="row">{t("Referring domains")}</th><td>{count(current?.domains.length)}</td><td>{count(previous?.domains.length)}</td></tr>
            </tbody>
          </table>
        </div>
        {newLinks && lostLinks ? (
          <p className="text-xs font-medium">{t("New links")} {number(newLinks.length)} · {t("Lost links")} {number(lostLinks.length)}</p>
        ) : <p className="muted text-xs">{t("Add both snapshots to see new and lost links.")}</p>}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{t("Backlink details")}</h3>
          <select aria-label={t("Links to display")} value={active.key} onChange={(event) => setSelected(event.target.value)}
            className="rounded-md border border-[var(--border)] bg-white px-2 py-1 text-xs">
            {views.map(({ key, label, rows }) => rows && <option key={key} value={key}>{t(label)}</option>)}
          </select>
        </div>
        <BacklinkTable key={active.key} label={t(active.label)} columns={[t("Source URL"), t("Target URL")]}
          rows={active.rows} empty={t("No links in this view.")} renderRow={({ sourceUrl, targetUrl }) => (
            <tr key={`${sourceUrl}\n${targetUrl}`}>
              <td className="[overflow-wrap:anywhere]"><bdi>{sourceUrl}</bdi></td>
              <td className="[overflow-wrap:anywhere]"><bdi>{targetUrl}</bdi></td>
            </tr>
          )} />
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">{t("Referring domains")}</h3>
        <p className="muted text-xs">{t("Domains are grouped by hostname with the www prefix removed. Other subdomains are counted separately.")}</p>
        {current && <p className="muted text-xs">{t("Flags describe patterns in the current export and are only prompts for review.")}</p>}
        <BacklinkTable label={t("Referring domains")}
          columns={[shared("Domain"), t("Current links"), t("Previous links"), t("Review reasons")]}
          rows={domains} empty={t("No referring domains in the selected exports.")} renderRow={(row) => (
            <tr key={row.domain}>
              <td className="[overflow-wrap:anywhere]"><bdi>{row.domain}</bdi></td>
              <td>{count(current && row.current)}</td>
              <td>{count(previous && row.previous)}</td>
              <td><ReviewReasons flags={row.flags} /></td>
            </tr>
          )} />
      </section>
    </>
  );
}

function CompetitorComparison({ site, project, current, competitor }: {
  site: string;
  project: string;
  current: SnapshotSelection;
  competitor: SnapshotSelection;
}) {
  const { t, number } = useBacklinkText();
  const { t: shared } = useUiLanguage();
  const comparison = useMemo(() => compareBacklinkCompetitor(current.snapshot, competitor.snapshot), [current.snapshot, competitor.snapshot]);
  const [selected,setSelected] = useState<string[]>([]);
  const [approved,setApproved] = useState<string|null>(null);
  const metadata = (selection: SnapshotSelection, scope: string) => ({
    site:scope,name:selection.name,source:selection.source,date:selection.date,coverage:selection.coverage,
  });
  const projectSource = metadata(current,project);
  const competitorSource = metadata(competitor,site);
  const reviewKey = JSON.stringify([projectSource,competitorSource,selected]);
  const plan = backlinkOpportunityReview(projectSource,competitorSource,comparison.competitorOnlyDomains,selected,approved===reviewKey);
  const download = () => {
    if (!plan) return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)+"\n"],{type:"application/json"}));
    const anchor=document.createElement("a"); anchor.href=url; anchor.download="siteradar-backlink-review.json"; anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  const metrics = [
    { label: "Shared referring domains", count: comparison.sharedDomains },
    { label: "Only in project export", count: comparison.projectOnlyDomains },
    { label: "Only in competitor export", count: comparison.competitorOnlyDomains.length },
  ] as const;

  return (
    <div className="space-y-3">
      <dl className="grid gap-2 sm:grid-cols-3">
        {metrics.map(({ label, count }) => (
          <div key={label}>
            <dt className="muted text-xs">{t(label)}</dt>
            <dd className="font-semibold">{number(count)}</dd>
          </div>
        ))}
      </dl>
      <BacklinkTable label={`${t("Only in competitor export")} · ${site}`} columns={[shared("Domain"), t("Unique backlinks"), t("Up to three URL pairs from the competitor file"), t("Select for opportunity review")]}
        rows={comparison.competitorOnlyDomains} empty={t("No referring domains appear exclusively in this competitor export.")}
        renderRow={({ domain, links, examples }) => <tr key={domain}>
          <td className="[overflow-wrap:anywhere]"><bdi>{domain}</bdi></td><td>{number(links)}</td>
          <td className="[overflow-wrap:anywhere]"><ul className="space-y-2">{examples.map(({sourceUrl,targetUrl}) =>
            <li key={JSON.stringify([sourceUrl,targetUrl])}><bdi>{sourceUrl}</bdi><br/><bdi>{targetUrl}</bdi></li>
          )}</ul></td>
          <td><input type="checkbox" aria-label={`${t("Select for opportunity review")} · ${domain}`}
            checked={selected.includes(domain)} disabled={!examples.length || (!selected.includes(domain) && selected.length>=backlinkReviewLimit)}
            onChange={event=>{setApproved(null);setSelected(values=>event.target.checked?[...values,domain]:values.filter(value=>value!==domain));}} /></td>
        </tr>} />
      {comparison.competitorOnlyDomains.length>0 && <section className="space-y-2" aria-label={t("Review opportunities")}>
        <h5 className="font-semibold">{t("Review opportunities")}</h5>
        <p className="muted text-xs">{t("Choose up to 20 domains from the competitor-only snapshot. These are research candidates, not recommendations to contact anyone. The comparison does not check links live.")}</p>
        <p role="status">{t("Selected domains")}: {number(selected.length)}</p>
        {selected.length>0 && <ul className="flex flex-wrap gap-2 text-xs">{selected.map(domain=><li key={domain}><bdi className="[overflow-wrap:anywhere]">{domain}</bdi></li>)}</ul>}
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" checked={approved===reviewKey} disabled={!selected.length}
            onChange={event=>setApproved(event.target.checked?reviewKey:null)}/>
          {t("I reviewed these examples for editorial relevance and will not use spam, paid links, or automated outreach.")}
        </label>
        <button className="btn" type="button" disabled={!plan} onClick={download}>{t("Download reviewed shortlist")}</button>
      </section>}
    </div>
  );
}

function CompetitorSlot({ position, site, project, otherSites, current, onSelect, onRemove }: {
  position: number;
  site?: string;
  project: string;
  otherSites: string[];
  current?: SnapshotSelection;
  onSelect: (site: string) => void;
  onRemove: () => void;
}) {
  const { t, number } = useBacklinkText();
  const [draft, setDraft] = useState("");
  const [attempted, setAttempted] = useState(false);
  const candidate = backlinkSite(draft);
  const overlap = candidate && [project, ...otherSites].some((other) =>
    isBacklinkSiteHost(candidate, other) || isBacklinkSiteHost(other, candidate),
  );

  return (
    <div className="min-w-0 space-y-3 rounded-lg border border-[var(--border)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold [overflow-wrap:anywhere]">
          {site ? <bdi>{site}</bdi> : `${t("Competitor site")} ${number(position)}`}
        </h4>
        <button type="button" className="btn" aria-label={`${t("Remove competitor")} ${site ?? number(position)}`} onClick={onRemove}>
          {t("Remove competitor")}
        </button>
      </div>
      {site ? <CompetitorSnapshot site={site} project={project} current={current} /> : (
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          setAttempted(true);
          if (candidate && !overlap) onSelect(candidate);
        }}>
          <div className="flex flex-wrap items-center gap-2">
            <input type="text" value={draft} maxLength={2048} autoCapitalize="none" autoComplete="off" spellCheck={false}
              dir="ltr" placeholder="example.com" aria-label={t("Enter the competitor’s hostname or website URL.")}
              onChange={(event) => setDraft(event.target.value)} className="max-w-sm" />
            <button type="submit" className="btn">{t("Use site")}</button>
          </div>
          {attempted && (!candidate || overlap) && <p className="form-error" role="alert">
            {t(overlap ? "Enter a different site from the project and other competitors." : "Enter a valid website URL or hostname.")}
          </p>}
        </form>
      )}
    </div>
  );
}

function CompetitorSnapshot({ site, project, current }: { site: string; project: string; current?: SnapshotSelection }) {
  const [value, setValue] = useState<SnapshotSelection>();
  const { t } = useBacklinkText();
  return (
    <>
      <SnapshotPicker label="Competitor snapshot" site={site} value={value} onChange={setValue} />
      {value && (current ? <CompetitorComparison key={`${current.id}:${value.id}`} site={site} project={project} current={current} competitor={value} />
        : <p className="muted text-xs">{t("Add your current project snapshot to compare referring domains.")}</p>)}
    </>
  );
}

export function BacklinkIntelligence({ projectUrl }: { projectUrl: string }) {
  return <BacklinkPanel key={projectUrl} site={backlinkSite(projectUrl)} />;
}

function BacklinkPanel({ site }: { site: string | null }) {
  const { t } = useBacklinkText();
  const [current, setCurrent] = useState<SnapshotSelection>();
  const [previous, setPrevious] = useState<SnapshotSelection>();
  const [competitors, setCompetitors] = useState<{ id: number; site?: string }[]>([]);
  const nextId = useRef(1);

  return (
    <section className="panel report-panel min-w-0 space-y-5">
      <div className="section-heading">
        <div>
          <h2><LinkSimple aria-hidden="true" size={18} />{t("Backlink intelligence")}</h2>
          <p>{t("Choose backlink exports to see which pages link to your site and how your profile changes between snapshots.")}</p>
        </div>
      </div>
      {site ? <>
        <div className="muted space-y-1 text-xs">
          <p>{t("Files stay in this browser tab without uploads. Selections clear when you leave this view or change projects.")}</p>
          <p>{t("Choose UTF-8 CSV files with source URL and target URL columns.")}</p>
          <p>{t("Use comparable exports with the same scope and filters. New and lost links are differences between files. This view does not check whether links are live.")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SnapshotPicker label="Current snapshot" site={site} value={current} onChange={setCurrent} />
          <SnapshotPicker label="Previous snapshot" site={site} value={previous} onChange={setPrevious} />
        </div>
        <ProjectBacklinks current={current?.snapshot} previous={previous?.snapshot} />

        <section className="space-y-3 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <h3 className="font-semibold">{t("Competitor comparisons")}</h3>
              <p className="muted text-xs">{t("Compare your current export with a separate CSV for each competitor.")}</p>
            </div>
            {competitors.length < MAX_COMPETITORS && <button className="btn" type="button" onClick={() => {
              const id = nextId.current++;
              setCompetitors((items) => [...items, { id }]);
            }}>{t("Add competitor")}</button>}
          </div>
          {competitors.map(({ id, site: competitorSite }, index) => (
            <CompetitorSlot key={id} position={index + 1} project={site} site={competitorSite} current={current}
              otherSites={competitors.flatMap((item) => item.id !== id && item.site ? [item.site] : [])}
              onSelect={(site) => setCompetitors((items) => items.map((item) => item.id === id ? { id, site } : item))}
              onRemove={() => setCompetitors((items) => items.filter((item) => item.id !== id))} />
          ))}
        </section>
      </> : <p className="muted text-xs">{t("A valid project URL is required to match backlink targets.")}</p>}
    </section>
  );
}
