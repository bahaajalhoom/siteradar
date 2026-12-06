"use client";

import { useEffect, useState, type FormEvent } from 'react';
import { AI_VISIBILITY_ENGINES, AI_VISIBILITY_TONES, aiVisibilityObservationKey, aiVisibilityPromptHistory, aiVisibilityToneStatus, analyzeAiVisibility, normalizeAiVisibilityObservation, normalizeAiVisibilityDomain, validateAiVisibilityToneReview, type AiVisibilityObservation, type AiVisibilityToneReview } from '@/lib/ai-visibility-insights';

import { useUiLanguage } from '@/components/ui-language';
import { assessVisibilityFrequency, visibilityMinimum, type VisibilityFrequency } from '@/lib/ai-visibility-insights';
import styles from './visibility-tracker.module.css';
import { VisibilityReadiness } from './visibility-readiness';

const storageKey = "siteradar:visibility-evidence-v1";
const sampleLimit = 60;
const form = { engine: 'chatgpt', query: '', citations: '', answer: '', date: '', country: '', language: '', status: 'observed' };
const copy = {
  cited: 'Cited', not_cited_in_this_answer: 'not cited', citations_unavailable: 'citations unavailable',
};
const split = (s: string) => s.split(/[,\r\n]+/).map(item => item.trim()).filter(Boolean);

const toneLabels = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative', mixed: 'Mixed' } as const;

function AnswerToneReview({ row, aliases, onReview }: {
  row: AiVisibilityObservation;
  aliases: readonly string[];
  onReview: (review: AiVisibilityToneReview | null) => void;
}) {
  const tone = aiVisibilityToneStatus(row, aliases);
  const [label, setLabel] = useState<string>(tone.state === 'reviewed' ? tone.review.label : '');
  const [quote, setQuote] = useState(tone.state === 'reviewed' ? tone.review.quote : '');
  const [error, setError] = useState('');
  if (tone.state === 'answer_unavailable') return <small className="muted">Tone: no answer text</small>;
  if (tone.state === 'alias_needed') return <small className="muted">Tone: add a brand alias to review</small>;
  if (tone.state === 'not_mentioned') return <small className="muted">Tone: brand not mentioned</small>;

  return (
    <div className={styles.toneReview}>
      {tone.state === 'reviewed' ? <>
        <small>Manual tone: <strong>{toneLabels[tone.review.label]}</strong> · <bdi>{tone.review.brandAlias}</bdi></small>
        <blockquote dir="auto">{tone.review.quote}</blockquote>
      </> : <small className="muted">Tone: not reviewed</small>}
      <details>
        <summary>{tone.state === 'reviewed' ? 'Edit tone review' : 'Review answer tone'}</summary>
        <form onSubmit={event => {
          event.preventDefault();
          const review = validateAiVisibilityToneReview(row.answer ?? '', label, quote, aliases);
          if (!review) { setError('Choose a tone and paste an exact quote from the captured answer that names a tracked brand.'); return; }
          onReview(review);
          setError('');
        }}>
          <p className="muted">Copy a short passage that includes the brand name. Use Neutral for a factual mention without a clear opinion; use Mixed when the passage is both favorable and unfavorable.</p>
          <details><summary>Show captured answer</summary><p className={styles.answer} dir="auto">{row.answer}</p></details>
          <label>Manual tone <select value={label} onChange={event => setLabel(event.target.value)} required>
            <option value="">Select a tone</option>
            {AI_VISIBILITY_TONES.map(item => <option value={item} key={item}>{toneLabels[item]}</option>)}
          </select></label>
          <label>Exact supporting quote <textarea dir="auto" value={quote} onChange={event => setQuote(event.target.value)} rows={3} maxLength={600} required /></label>
          <div className={styles.toneActions}>
            <button className="btn" type="submit">Save tone review</button>
            {tone.state === 'reviewed' && <button className="btn" type="button" onClick={() => { onReview(null); setLabel(''); setQuote(''); setError(''); }}>Remove review</button>}
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      </details>
    </div>
  );
}

function PromptHistory({ observations, siteDomain }: {
  observations: readonly AiVisibilityObservation[];
  siteDomain: string;
}) {
  const history = aiVisibilityPromptHistory(observations, siteDomain);
  const [selected, setSelected] = useState('');
  const tracked = history.find(item => item.key === selected) ?? history[0];
  const comparison = tracked?.comparison;
  const timestamp = (value: string) => <time dateTime={value} dir="ltr">{value.slice(0, 16).replace('T', ' ')} UTC</time>;
  const citeStatus = (cited: boolean | null) => cited === null ? 'No domain configured' : cited ? 'Cited' : 'Not cited';
  return <section className="panel report-panel">
    <h2>AI Prompt History</h2>
    <p className="muted">Compare the two latest complete citation captures for the same query, engine, country and language. A change here is not a change in global visibility.</p>
    {!tracked ? <p>Save two observations of the same query, engine and locale at different times to see history.</p> : <>
      <label>Repeated prompt <select value={tracked.key} onChange={event => setSelected(event.target.value)}>
        {history.map(item => <option key={item.key} value={item.key}>
          {AI_VISIBILITY_ENGINES[item.newest.engine]} · {item.newest.query} · {item.newest.country ?? 'No country'} / {item.newest.language ?? 'No language'}
        </option>)}
      </select></label>
      {comparison ? <div className={styles.promptComparison} aria-label="Citation comparison">
        <p>Earlier: {timestamp(comparison.earlier.checkedAt)} · {comparison.earlier.count} links · {citeStatus(comparison.earlier.siteCited)}.</p>
        <p>Later: {timestamp(comparison.latest.checkedAt)} · {comparison.latest.count} links · {citeStatus(comparison.latest.siteCited)}.</p>
        {comparison.latest.checkedAt !== tracked.newest.checkedAt && <p className="muted">More recent incomplete captures were excluded from this comparison.</p>}
        {comparison.added.length + comparison.removed.length > 0
          ? <details><summary>{comparison.added.length} added · {comparison.removed.length} removed</summary>
            {([['Added citation links', comparison.added], ['Removed citation links', comparison.removed]] as const).map(([heading, links]) =>
              links.length > 0 && <div key={heading}><h3>{heading}</h3><ul>{links.map(url =>
                <li key={url}><a href={url} target="_blank" rel="noopener noreferrer"><bdi>{url}</bdi></a></li>)}</ul></div>)}
          </details> : <p>No citation links changed between these two saved answers.</p>}
      </div> : <p>{tracked.comparableLocale
        ? 'Two complete citation captures are needed to compare this prompt.'
        : 'Country and language must be supplied on both captures to compare them.'}</p>}
      <details>
        <summary>Capture history ({tracked.captures.length})</summary>
        <ul>{tracked.captures.map(capture => <li key={capture.checkedAt}>{timestamp(capture.checkedAt)} · {capture.source === 'manual' ? 'Manual capture' : 'Imported evidence'} · {
          capture.status === 'observed' ? 'Complete citations recorded'
            : capture.status === 'citations_unavailable' ? 'Incomplete citations' : capture.status.replaceAll('_', ' ')
        }</li>)}</ul>
      </details>
    </>}
  </section>;
}

const frequencyLabels: Record<VisibilityFrequency, readonly [string,string]> = {
  setup_needed:['Setup needed','ناقص إعداد'],
  not_measured:['Not measured','لم يُقَس'],
  insufficient:['Not enough evidence','بيانات ما بتكفي'],
  always:['Always in this sample','دائمًا بالعينة'],
  sometimes:['Sometimes in this sample','أحيانًا بالعينة'],
  not_observed:['Not observed in this sample','ما ظهر بالعينة'],
};

function VisibilityFrequencyPanel({ observations, siteDomain, aliases }: {
  observations: readonly AiVisibilityObservation[]; siteDomain: string; aliases: readonly string[];
}) {
  const {language}=useUiLanguage();
  const ar=language==="ar";
  const t=(en:string,arabic:string)=>ar?arabic:en;
  const [includePrompted,setIncludePrompted]=useState(false);
  const results=assessVisibilityFrequency(observations,siteDomain,aliases,includePrompted);
  const format=new Intl.NumberFormat(language);
  const label=(value:VisibilityFrequency)=>frequencyLabels[value][ar?1:0];
  return <section id="visibility-evidence" className="panel report-panel" aria-label={t("Does AI recognize my site?","هل الذكاء الاصطناعي متعرّف على موقعي؟")} dir={ar?"rtl":"ltr"}>
    <h2>{t("Does AI recognize my site?", "هل الذكاء الاصطناعي متعرّف على موقعي؟")}</h2>
    <p>{t("We show a separate verdict for brand mentions and links to your domain. These verdicts describe your captured answers, not every answer the engine may give.","بتشوف حكم منفصل لذكر اسمك والاستشهاد برابط موقعك. الحكم عن الإجابات اللي حفظتها، مش عن كل إجابات المحرك.")}</p>
    <p className="muted">{t(
      `A verdict needs at least ${visibilityMinimum.captureCount} usable answers across ${visibilityMinimum.utcDays} different UTC dates per engine and signal. An incomplete source list never counts as not cited.`,
      `الحكم بده على الأقل ${format.format(visibilityMinimum.captureCount)} إجابات صالحة بيومين مختلفين بتوقيت UTC لكل محرك ونوع دليل. إذا قائمة المصادر ناقصة، ما بنحسبها «ما استشهد».`,
    )}</p>
    <label className={styles.frequencyToggle}>
      <input type="checkbox" checked={includePrompted} onChange={e=>setIncludePrompted(e.target.checked)} />
      {t("Include prompts that name the brand or domain","ضمّن الأسئلة اللي بتذكر الاسم أو الدومين")}
    </label>
    <div className={styles.frequencyGrid}>
      {results.map(row=><article className={styles.frequencyCard} key={row.engine} aria-label={AI_VISIBILITY_ENGINES[row.engine]}>
        <h3>{AI_VISIBILITY_ENGINES[row.engine]}</h3>
        <dl>
          {([
            [t("Links to your site","الاستشهاد برابطك"),row.citations,t("Add a valid domain above.","أضف دومين صحيح فوق.")],
            [t("Brand mentioned","ذكر اسم الموقع"),row.mentions,t("Add a brand alias above.","أضف اسم الموقع فوق.")],
          ] as const).map(([title,metric,setup])=><div key={title}>
            <dt>{title}</dt>
            <dd><strong data-state={metric.state}>{label(metric.state)}</strong>
              {metric.state==="setup_needed"? <small>{setup}</small>:metric.total>0&&
                <small>{t(
                  `${format.format(metric.hits)} of ${format.format(metric.total)} usable answers · ${format.format(metric.days)} UTC dates`,
                  `${format.format(metric.hits)} من ${format.format(metric.total)} إجابة صالحة · ${format.format(metric.days)} أيام UTC`,
                )}</small>}
            </dd>
          </div>)}
        </dl>
        {row.partialPositive>0&&<small className="muted">{t(
          `Site links seen in incomplete captures: ${format.format(row.partialPositive)}. Excluded from the verdict.`,
          `روابط للموقع بعينات ناقصة: ${format.format(row.partialPositive)}. ما دخلت بالحكم.`,
        )}</small>}
        {row.omittedPrompted>0&&<small className="muted">{t(
          `Named prompts excluded: ${format.format(row.omittedPrompted)}`,
          `أسئلة مستبعدة ذكرت الاسم أو الدومين: ${format.format(row.omittedPrompted)}`,
        )}</small>}
      </article>)}
    </div>
  </section>;
}

export function VisibilityTracker() {
  const [observations, setObservations] = useState<AiVisibilityObservation[]>([]);
  const [siteDomain, setSiteDomain] = useState('');
  const [brands, setBrands] = useState('');
  const [competitors, setCompetitors] = useState('');
  const [fields, setFields] = useState(form);
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (data && typeof data === 'object') {
        setObservations(Array.isArray(data.observations) ? data.observations.slice(0, sampleLimit).flatMap((row: unknown) => normalizeAiVisibilityObservation(row) ?? []) : []);
        if (typeof data.siteDomain === 'string') setSiteDomain(data.siteDomain.slice(0, 253));
        if (typeof data.brands === 'string') setBrands(data.brands.slice(0, 500));
        if (typeof data.competitors === 'string') setCompetitors(data.competitors.slice(0, 500));
      }
    } catch { setMessage('Saved evidence could not be loaded.'); }
    setSaved(true);
  }, []);

  useEffect(() => {
    if (!saved) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ observations, siteDomain, brands, competitors })); }
    catch { setMessage('Browser storage is full or unavailable. Evidence is only in this tab.'); }
  }, [observations, siteDomain, brands, competitors, saved]);

  function add(observation: AiVisibilityObservation | null) {
    if (!observation) { setMessage('Invalid evidence. Check the query, date, engine and public citation URLs.'); return false; }
    setObservations(rows => [observation, ...rows].slice(0, sampleLimit));
    setMessage('Observation saved on this device.');
    return true;
  }

  function addManual(e: FormEvent) {
    e.preventDefault();
    const fallback = fields.date ? new Date(fields.date) : new Date();
    if (!Number.isFinite(fallback.getTime())) { setMessage('Pick a valid date.'); return; }
    if (add(normalizeAiVisibilityObservation({ engine: fields.engine, query: fields.query, source: 'manual',
      checkedAt: fallback.toISOString(), status: fields.status, citations: fields.citations.split(/\r?\n/).map(url => url.trim()).filter(Boolean), answer: fields.answer,
      country: fields.country || undefined, language: fields.language || undefined,
    }))) setFields({ ...form, engine: fields.engine });
  }

  function importEvidence(e: FormEvent) {
    e.preventDefault();
    try {
      const data: Record<string, unknown> = JSON.parse(raw);
      if (data?.engine !== 'Google AI Mode') throw new Error();
      if (data.error || !data.status) throw new Error();
      const sourceLinks = Array.isArray(data.sourceLinks) ? data.sourceLinks : [];
      const complete = typeof data.citationsChecked === 'number' && data.citationsChecked === sourceLinks.length && sourceLinks.length > 0;
      const status = data.status === 'cited' || data.status === 'not_cited_in_this_answer' ? (complete ? 'observed' : 'citations_unavailable')
        : ['answer_unavailable', 'citations_unavailable', 'provider_unavailable'].includes(String(data.status)) ? data.status : null;
      if (add(normalizeAiVisibilityObservation({ engine: 'google_ai_mode', query: data.query, source: 'provider',
        checkedAt: data.checkedAt, status, citations: complete ? sourceLinks : [...sourceLinks, ...(Array.isArray(data.matchingCitations) ? data.matchingCitations : [])], country: data.country, language: data.language,
      }))) {
        setRaw('');
        if (!siteDomain && typeof data.domain === 'string') setSiteDomain(data.domain.slice(0,253));
        if (!complete && typeof data.status === 'string' && data.status in copy)
          setMessage('Saved. The citation list is incomplete, so this sample does not count in the citation rate.');
      }
    } catch { setMessage('Paste a compatible Google AI Mode JSON capture, not an AI summary.'); }
  }

  const aliases = split(brands);
  const metrics = analyzeAiVisibility(observations, { siteDomain: siteDomain.trim(), brandAliases: aliases, competitorDomains: split(competitors) });
  const toneCounts = { positive: 0, neutral: 0, negative: 0, mixed: 0 };
  let unreviewedTones = 0;
  for (const row of metrics.observations) {
    const tone = aiVisibilityToneStatus(row, aliases);
    if (tone.state === 'reviewed') toneCounts[tone.review.label]++;
    if (tone.state === 'not_reviewed') unreviewedTones++;
  }
  return (
    <div className={`report-panel ${styles.tracker}`}>
      <section className="panel report-panel">
        <h2>What to track</h2>
        <div className={`filters ${styles.fields}`}>
          <label>Website domain <input value={siteDomain} maxLength={253} placeholder="siteradar.site" onChange={e => setSiteDomain(e.target.value)} /></label>
          <label>Brand aliases <input value={brands} maxLength={500} placeholder="SiteRadar, Site Radar" onChange={e => setBrands(e.target.value)} /></label>
          <label>Competitor domains <input value={competitors} maxLength={500} placeholder="example.com, another.example" onChange={e => setCompetitors(e.target.value)} /></label>
        </div>
        <p className="muted">The latest 60 entries live in this browser only. Don’t paste confidential prompts, answers or API keys. Mentions are exact brand-name matches. Tone reviews are manual, not AI-generated.</p>
      </section>
      <VisibilityFrequencyPanel observations={metrics.observations} siteDomain={siteDomain} aliases={aliases} />
      <section className="panel report-panel">
        <h2>Coverage by engine</h2>
        <div className={`table-scroll ${styles.table}`}><table>
          <thead><tr><th>Engine</th><th>Saved</th><th>Domain cited</th><th>Brand mentioned</th></tr></thead>
          <tbody>{metrics.engines.map(row => <tr key={row.engine}>
            <th scope="row">{AI_VISIBILITY_ENGINES[row.engine]}</th><td>{row.total}</td>
            <td>{row.citationChecks && normalizeAiVisibilityDomain(siteDomain) ? `${row.cited}/${row.citationChecks}` : 'Not measured'}{row.partiallyCited > 0 && <small> (+{row.partiallyCited} partial)</small>}</td>
            <td>{row.mentionChecks && brands.trim() ? `${row.mentioned}/${row.mentionChecks}` : 'Not measured'}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="muted">Rates use the saved answers with the relevant evidence. They do not estimate visibility across all searches.</p>
      </section>
      <section className="panel report-panel">
        <h2>Citation gap</h2>
        <p>Answers that cite a tracked competitor but not your website.</p>
        {!metrics.citationGaps.length ? <p className="muted">No gap found in the saved evidence. Add competitor domains and complete citation lists.</p>
          : <ul>{metrics.citationGaps.map((item, i) => (
            <li key={i}><strong>{AI_VISIBILITY_ENGINES[item.engine]}</strong> · <bdi>{item.query}</bdi><ul>
              {item.competitors.flatMap(competitor => competitor.urls.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer"><bdi>{url}</bdi></a></li>))}
            </ul></li>
          ))}</ul>}
      </section>
      <section id="add-visibility-evidence" className="panel report-panel">
        <h2>Add evidence</h2>
        <p>Save an actual answer and its source links for the engine you checked. No account or connector required to log evidence.</p>
        <details><summary>Import a Google AI Mode JSON capture (optional)</summary>
          <form onSubmit={importEvidence}>
            <label>Google AI Mode evidence JSON<textarea value={raw} onChange={e => setRaw(e.target.value)} rows={3} maxLength={120000} /></label>
            <button type="submit" className="btn" disabled={!raw.trim()}>Import evidence</button>
          </form>
        </details>
        <details><summary>Add captured answer manually</summary>
          <form onSubmit={addManual} className="report-panel">
            <div className={`filters ${styles.fields}`}>
              <label>Engine <select value={fields.engine} onChange={e => setFields({ ...fields, engine:e.target.value })}>
                {Object.entries(AI_VISIBILITY_ENGINES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select></label>
              <label>Capture date <input type="datetime-local" value={fields.date} onChange={e => setFields({ ...fields, date:e.target.value })} /></label>
              <label>Evidence state <select value={fields.status} onChange={e => setFields({ ...fields, status:e.target.value })}>
                <option value="observed">Complete citations recorded</option><option value="citations_unavailable">Citations unavailable</option><option value="answer_unavailable">Answer unavailable</option>
              </select></label>
              <label>Country code <input maxLength={2} placeholder="us" value={fields.country} onChange={e => setFields({ ...fields, country:e.target.value })} /></label>
              <label>Language code <input maxLength={2} placeholder="en" value={fields.language} onChange={e => setFields({ ...fields, language:e.target.value })} /></label>
            </div>
            <label>Query <input required maxLength={240} value={fields.query} onChange={e => setFields({ ...fields, query:e.target.value })} /></label>
            <label>Citation URLs (one per line)<textarea maxLength={24000} value={fields.citations} onChange={e => setFields({ ...fields, citations:e.target.value })} rows={4} /></label>
            <label>Answer text (optional, for brand mentions and tone review)<textarea maxLength={12000} value={fields.answer} onChange={e => setFields({ ...fields, answer:e.target.value })} rows={4} /></label>
            <button className="btn" type="submit">Save observation</button>
          </form>
        </details>
        <p role="status">{message}</p>
      </section>
      <VisibilityReadiness siteDomain={siteDomain} onChooseDomain={setSiteDomain} />
      <PromptHistory observations={metrics.observations} siteDomain={siteDomain} />
      <section className="panel report-panel">
        <h2>Recent observations</h2>
        <div className={styles.toneOverview}>
          <h3>Brand tone in saved answers</h3>
          <p className="muted">Manual reviews with a quote, not a reputation score. Missing answers and answers that don’t name the brand are excluded.</p>
          <ul className={styles.toneCounts} aria-label="Manual tone counts">
            {AI_VISIBILITY_TONES.map(tone => <li key={tone}>{toneLabels[tone]}: <strong>{toneCounts[tone]}</strong></li>)}
            <li>Not reviewed: <strong>{unreviewedTones}</strong></li>
          </ul>
        </div>
        <ul className={styles.observations}>{metrics.observations.map(row => {
          const key = aiVisibilityObservationKey(row);
          return <li key={key}>
            <div><strong>{AI_VISIBILITY_ENGINES[row.engine]}</strong> · <bdi>{row.query}</bdi> · {row.checkedAt.slice(0, 10)} · {row.source === 'manual' ? 'Manual capture' : 'Imported evidence'} · {row.status.replaceAll('_', ' ')}</div>
            <AnswerToneReview row={row} aliases={aliases} onReview={review => {
              setObservations(rows => rows.map(item => {
                if (aiVisibilityObservationKey(item) !== key) return item;
                const { toneReview: _, ...withoutReview } = item;
                return review ? normalizeAiVisibilityObservation({ ...withoutReview, toneReview: review }) ?? withoutReview : withoutReview;
              }));
              setMessage(review ? 'Manual tone review saved on this device.' : 'Tone review removed.');
            }} />
          </li>;
        })}</ul>
        {observations.length > 0 && <button type="button" className="btn" onClick={() => {
          if (window.confirm('Delete the AI visibility observations saved in this browser?')) {
            setObservations([]);
            setMessage('Observations cleared.');
          }
        }}>Clear saved observations</button>}
      </section>
    </div>
  );
}
