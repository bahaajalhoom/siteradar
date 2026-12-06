"use client";

import { useEffect, useState, type FormEvent } from 'react';
import { AI_VISIBILITY_ENGINES, analyzeAiVisibility, normalizeAiVisibilityObservation, normalizeAiVisibilityDomain, type AiVisibilityObservation } from '@/lib/ai-visibility-insights';

import styles from './visibility-tracker.module.css';

const storageKey = "siteradar:visibility-evidence-v1";
const sampleLimit = 60;
const form = { engine: 'chatgpt', query: '', citations: '', answer: '', date: '', country: '', language: '', status: 'observed' };
const copy = {
  cited: 'Cited', not_cited_in_this_answer: 'not cited', citations_unavailable: 'citations unavailable',
};
const split = (s: string) => s.split(/[,\r\n]+/).map(item => item.trim()).filter(Boolean);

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

  function importMcp(e: FormEvent) {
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
    } catch { setMessage('Paste the raw JSON from the MCP Google AI Mode tool, not an AI summary.'); }
  }

  const metrics = analyzeAiVisibility(observations, { siteDomain: siteDomain.trim(), brandAliases: split(brands), competitorDomains: split(competitors) });
  return (
    <div className={`report-panel ${styles.tracker}`}>
      <section className="panel report-panel">
        <h2>What to track</h2>
        <div className={`filters ${styles.fields}`}>
          <label>Website domain <input value={siteDomain} maxLength={253} placeholder="siteradar.site" onChange={e => setSiteDomain(e.target.value)} /></label>
          <label>Brand aliases <input value={brands} maxLength={500} placeholder="SiteRadar, Site Radar" onChange={e => setBrands(e.target.value)} /></label>
          <label>Competitor domains <input value={competitors} maxLength={500} placeholder="example.com, another.example" onChange={e => setCompetitors(e.target.value)} /></label>
        </div>
        <p className="muted">The latest 60 entries live in this browser only. Don’t paste confidential prompts, answers or API keys. Mentions are exact brand-name matches, not sentiment.</p>
      </section>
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
      <section className="panel report-panel">
        <h2>Add evidence</h2>
        <form onSubmit={importMcp}>
          <label>Google AI Mode MCP JSON<textarea value={raw} onChange={e => setRaw(e.target.value)} rows={3} maxLength={120000} /></label>
          <button type="submit" className="btn" disabled={!raw.trim()}>Import MCP result</button>
        </form>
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
            <label>Answer text (optional, for brand mentions)<textarea maxLength={12000} value={fields.answer} onChange={e => setFields({ ...fields, answer:e.target.value })} rows={4} /></label>
            <button className="btn" type="submit">Save observation</button>
          </form>
        </details>
        <p role="status">{message}</p>
      </section>
      <section className="panel report-panel">
        <h2>Recent observations</h2>
        <ul>{metrics.observations.map((row, index) => (
          <li key={index}><strong>{AI_VISIBILITY_ENGINES[row.engine]}</strong> · <bdi>{row.query}</bdi> · {row.checkedAt.slice(0, 10)} · {row.source === 'manual' ? 'Manual capture' : 'MCP import'} · {row.status.replaceAll('_', ' ')}</li>
        ))}</ul>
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
