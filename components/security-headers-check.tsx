"use client";

import { useState } from 'react';
import { auditResponseHeaders, HEADER_INPUT_LIMIT, type HeaderAudit, type HeaderCheck } from '@/lib/security-headers';

const labels: Record<HeaderCheck['status'], string> = {
  present: 'Present', not_seen: 'Not seen', review: 'Review', not_assessed: 'Not assessed',
};

export function SecurityHeadersCheck() {
  const [raw, setRaw] = useState('');
  const [scheme, setScheme] = useState<'unknown' | 'https' | 'http'>('unknown');
  const [result, setResult] = useState<HeaderAudit | null>(null);

  return <div className="report-panel">
    <section className="panel report-panel">
      <h2>Paste one response</h2>
      <p className="muted">Copy the final page response after redirects. Remove Set-Cookie contents and any tokens or private values if possible. If reviewing cookies, redact each name and value but keep its attribute flags.</p>
      <form className="report-panel" onSubmit={event => {
        event.preventDefault();
        setResult(auditResponseHeaders(raw, scheme));
        setRaw('');
      }}>
        <label>Response scheme {' '}<select value={scheme} onChange={event => {
          setScheme(event.target.value as typeof scheme);
          setResult(null);
        }}>
          <option value="unknown">Not provided</option>
          <option value="https">HTTPS</option>
          <option value="http">HTTP</option>
        </select></label>
        <label>HTTP response headers<textarea value={raw} onChange={event => { setRaw(event.target.value); setResult(null); }}
          rows={8} maxLength={HEADER_INPUT_LIMIT} autoComplete="off" spellCheck={false} required
          placeholder={'HTTP/2 200\nContent-Type: text/html\nX-Content-Type-Options: nosniff'} /></label>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: '.5rem'}}>
          <button className="btn" type="submit">Review pasted headers</button>
          <button className="btn" type="button" onClick={() => { setRaw(''); setResult(null); setScheme('unknown'); }}>Clear</button>
        </div>
      </form>
      <p className="muted">Runs in this tab. Header text is not uploaded or saved and is cleared when you submit.</p>
    </section>
    {result && (result.ok ? <section className="panel report-panel" aria-labelledby="header-results">
      <h2 id="header-results">Response evidence</h2>
      <p role="status">{result.headerCount} header lines examined{result.statusCode ? ` · HTTP ${result.statusCode}` : ''}.</p>
      <dl style={{overflowWrap: 'anywhere'}}>
        {result.checks.map(check => <div key={check.id}>
          <dt><strong>{check.title}</strong> · {labels[check.status]}</dt>
          <dd>{check.evidence}</dd>
        </div>)}
      </dl>
      <p className="muted">“Not seen” means absent from what was pasted, not a confirmed problem. Findings do not certify the site as secure.</p>
    </section> : <p role="alert">{result.error}</p>)}
  </div>;
}
