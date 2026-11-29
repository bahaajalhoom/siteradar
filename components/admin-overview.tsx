'use client';

import { useEffect, useState } from 'react';
import type { Audit, User } from '@/lib/types';
import { apiFetch } from '@/lib/api';
import { safeReturnPath } from '@/lib/workspace-routes';
import { LanguageSwitch, UiText, useUiLanguage } from './ui-language';
import styles from './admin-overview.module.css';

type ProjectInfo = { id: string; name: string; origin: string };
type ProjectRow = ProjectInfo & { scans: number };
type ScanRow = { id: string; status: Audit['status']; createdAt: string; url: string | null; score: number | null; pages: number | null; findings: number | null };
type Page<T> = { items: T[]; page: number; hasNext: boolean };
type AdminUser = User & { projects: number; scans: number; createdAt: string; lastLoginAt: string | null; loginCount: number; activeSessions: number };
type Directory =
  | ({ view: 'users'; totals: { users: number; signedIn: number; projects: number; scans: number } } & Page<AdminUser>)
  | ({ view: 'projects'; owner: User } & Page<ProjectRow>)
  | ({ view: 'scans'; owner: User; project: ProjectInfo | null } & Page<ScanRow>)
  | { view: 'audit'; owner: User; project: ProjectInfo | null; audit: Audit };

function adminHref(params: Record<string, string | number> = {}) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  return '/admin-ahm/' + (query.size ? '?' + query : '');
}

export function AdminOverview() {
  const [data, setData] = useState<Directory | null>(null);
  const [error, setError] = useState('');
  const [emailVerification, setEmailVerification] = useState(false);
  const [adminRecovery, setAdminRecovery] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const { t, language } = useUiLanguage();
  const format = new Intl.NumberFormat(language);
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const date = (value: string) => Number.isNaN(Date.parse(value)) ? '—' : dateFormat.format(new Date(value));
  const number = (value: number | null) => typeof value === 'number' && Number.isFinite(value) ? format.format(value) : '—';

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch('/api/admin/overview' + window.location.search, {
          cache: 'no-store', signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          const next = safeReturnPath(window.location.pathname + window.location.search);
          window.location.replace('/sign-in/?next=' + encodeURIComponent(next));
          return;
        }
        if (response.status === 403) {
          const result = await response.json().catch(() => null);
          if (controller.signal.aborted) return;
          setError(result?.error === 'Admin email verification is unavailable.'
            ? 'Admin email verification is unavailable.'
            : 'Admin access required.');
          setEmailVerification(result?.emailVerification === true);
          setAdminRecovery(result?.adminRecovery === true);
          return;
        }
        if (response.status === 404) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.error === 'Admin record not found.'
            ? 'Admin record not found.'
            : 'The connected API does not have the admin endpoint yet.');
        }
        if (!response.ok) throw new Error('Could not load the admin workspace.');
        const result = await response.json() as { data: Directory };
        if (!controller.signal.aborted) setData(result.data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load the admin workspace.');
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function verifyEmail(action: 'send' | 'verify' | 'recover') {
    setVerificationPending(true);
    setVerificationError('');
    try {
      const response = await apiFetch('/api/admin/email-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'send' ? { action } : { action, code: verificationCode }),
      });
      if (response.status === 401) {
        window.location.replace('/sign-in/?next=' + encodeURIComponent(safeReturnPath(window.location.pathname + window.location.search)));
        return;
      }
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || 'Admin email verification is unavailable.');
      }
      if (action === 'send') setVerificationSent(true);
      else window.location.reload();
    } catch (cause) {
      setVerificationError(cause instanceof Error ? cause.message : 'Admin email verification is unavailable.');
    } finally {
      setVerificationPending(false);
    }
  }

  const owner = data && data.view !== 'users' ? data.owner : null;
  const project = data && (data.view === 'scans' || data.view === 'audit') ? data.project : null;
  const pageParams: Record<string, string> = data?.view === 'projects' ? { user: data.owner.id } :
    data?.view === 'scans' ? (data.project ? { project: data.project.id } : { scans: data.owner.id }) : {};
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.brand} href="/app/">SiteRadar</a>
        <LanguageSwitch />
      </header>
      <nav className={styles.crumbs} aria-label={t('Admin navigation')}>
        <a href={adminHref()}><UiText text="Users" /></a>
        {owner && <a href={adminHref({ user: owner.id })}><bdi>{owner.name}</bdi></a>}
        {project && <a href={adminHref({ project: project.id })}><bdi>{project.name}</bdi></a>}
        {data?.view === 'audit' && <span aria-current="page"><UiText text="Scan report" /></span>}
      </nav>
      <div className={styles.intro}>
        <span className="public-eyebrow"><UiText text="ADMINISTRATION" /></span>
        <h1><UiText text={data?.view === 'audit' ? 'Scan report' : data?.view === 'scans' ? 'Scans' : data?.view === 'projects' ? 'Projects' : 'Users'} /></h1>
        {owner && <p><bdi>{owner.name}</bdi> · <bdi>{owner.email}</bdi></p>}
        {data?.view === 'projects' && <a className="btn outline" href={adminHref({ scans: data.owner.id })}><UiText text="View all scans" /></a>}
      </div>
      {error && !emailVerification && !adminRecovery && <div className={styles.notice} role="alert">
        <p>{t(error)}</p>
      </div>}
      {(emailVerification || adminRecovery) && (
        <section className={styles.panel}>
          <h2><UiText text={adminRecovery ? "Activate administrator access" : "Verify your SiteRadar email"} /></h2>
          <p><UiText text={adminRecovery
            ? "Enter the one-time activation code for the owner account."
            : "Confirm your company email to open the admin directory in this session."} /></p>
          {!adminRecovery && verificationSent && <p role="status"><UiText text="Check your inbox for the verification code." /></p>}
          <form className={styles.verification} onSubmit={event => {
            event.preventDefault();
            void verifyEmail(adminRecovery ? 'recover' : verificationSent ? 'verify' : 'send');
          }}>
            {(adminRecovery || verificationSent) && <label>
              <UiText text={adminRecovery ? "Activation code" : "Verification code"} />
              <input dir="ltr" type={adminRecovery ? "password" : "text"} autoComplete="one-time-code" required maxLength={32} pattern="[0-9a-fA-F]{32}"
                value={verificationCode} onChange={event => setVerificationCode(event.target.value.trim())} />
            </label>}
            <button type="submit" className="btn primary" disabled={verificationPending}>
              <UiText text={adminRecovery ? 'Activate access' : verificationSent ? 'Verify code' : 'Send verification code'} />
            </button>
            {!adminRecovery && verificationSent && <button type="button" className="btn outline" disabled={verificationPending}
              onClick={() => void verifyEmail('send')}><UiText text="Resend code" /></button>}
          </form>
          {verificationError && <p role="alert">{t(verificationError)}</p>}
        </section>
      )}
      {!error && !data && <p className={styles.notice} role="status"><UiText text="Loading admin workspace…" /></p>}
      {data?.view === 'users' && (
        <>
        <dl className={styles.metrics}>
          {[
            ['Registered accounts', data.totals.users],
            ['Accounts with valid sessions', data.totals.signedIn],
            ['Projects', data.totals.projects],
            ['Scans', data.totals.scans],
          ].map(([label, value]) => <div key={label}><dt>{t(String(label))}</dt><dd>{number(Number(value))}</dd></div>)}
        </dl>
        <p className={styles.activityNote}><UiText text="Login history is recorded from this update. Valid sessions do not indicate who is online now." /></p>
        <AdminTable labels={['Name', 'Email', 'Created', 'Last successful login', 'Recorded logins', 'Valid sessions', 'Projects', 'Scans']}>
          {data.items.map(user => <tr key={user.id}>
            <th scope="row"><a href={adminHref({ user: user.id })}><bdi>{user.name}</bdi></a></th>
            <td><bdi>{user.email}</bdi></td>
            <td>{date(user.createdAt)}</td>
            <td>{user.lastLoginAt ? date(user.lastLoginAt) : '—'}</td>
            <td>{number(user.loginCount)}</td>
            <td>{number(user.activeSessions)}</td>
            <td>{number(user.projects)}</td>
            <td><a href={adminHref({ scans: user.id })} aria-label={t('View all scans') + ' · ' + user.name}>{number(user.scans)}</a></td>
          </tr>)}
        </AdminTable>
        </>
      )}
      {data?.view === 'projects' && (
        <AdminTable labels={['Project', 'Website', 'Scans']}>
          {data.items.map(item => <tr key={item.id}>
            <th scope="row"><a href={adminHref({ project: item.id })}><bdi>{item.name}</bdi></a></th>
            <td><bdi>{item.origin}</bdi></td>
            <td>{number(item.scans)}</td>
          </tr>)}
        </AdminTable>
      )}
      {data?.view === 'scans' && (
        <AdminTable labels={['Scan', 'Website', 'Status', 'Score', 'Pages', 'Issues']}>
          {data.items.map(scan => <tr key={scan.id}>
            <th scope="row"><a href={adminHref({ audit: scan.id })}>{date(scan.createdAt)}</a></th>
            <td><bdi>{scan.url ?? '—'}</bdi></td>
            <td>{t(scan.status)}</td>
            <td>{number(scan.score)}</td>
            <td>{number(scan.pages)}</td>
            <td>{number(scan.findings)}</td>
          </tr>)}
        </AdminTable>
      )}
      {data?.view === 'audit' && <AuditStatistics audit={data.audit} date={date} number={number} />}
      {data && data.view !== 'audit' && (data.page > 1 || data.hasNext) && (
        <nav className={styles.pagination} aria-label={t('Pagination')}>
          {data.page > 1 && <a className="btn outline" href={adminHref({ ...pageParams, page: data.page - 1 })}><UiText text="Previous" /></a>}
          <span>{t('Page')} {number(data.page)}</span>
          {data.hasNext && <a className="btn outline" href={adminHref({ ...pageParams, page: data.page + 1 })}><UiText text="Next" /></a>}
        </nav>
      )}
    </main>
  );
}

function AdminTable({ labels, children }: { labels: string[]; children: React.ReactNode[] }) {
  return (
    <div className={styles.tableWrap} tabIndex={0}>
      <table className={styles.table}>
        <thead><tr>{labels.map(label => <th scope="col" key={label}><UiText text={label} /></th>)}</tr></thead>
        <tbody>{children.length ? children : <tr><td colSpan={labels.length}><UiText text="No records yet." /></td></tr>}</tbody>
      </table>
    </div>
  );
}

function AuditStatistics({ audit, date, number }: {
  audit: Audit;
  date: (value: string) => string;
  number: (value: number | null) => string;
}) {
  const { t } = useUiLanguage();
  const performance = audit.performance;
  const stats = [
    { label: 'Overall score', value: audit.score },
    { label: 'Pages crawled', value: audit.pages.length },
    { label: 'Issues', value: audit.findings.length },
    { label: 'Keywords', value: audit.config.keywords?.length ?? 0 },
  ];
  return (
    <section className={styles.report}>
      <div className={styles.notice}>
        <strong><bdi>{audit.url}</bdi></strong>
        <p>{t(audit.status)} · {date(audit.createdAt)}</p>
        {audit.error && <p>{audit.error}</p>}
      </div>
      <dl className={styles.metrics}>
        {stats.map(stat => <div key={stat.label}>
          <dt>{t(stat.label)}</dt><dd>{number(stat.value)}</dd>
        </div>)}
      </dl>
      <div className={styles.cards}>
        <section className={styles.panel}>
          <h2><UiText text="Category scores" /></h2>
          {audit.scores.length ? <dl className={styles.breakdown}>
            {audit.scores.map(score => <div key={score.category}><dt>{t(score.category)}</dt><dd>{number(score.value)}</dd></div>)}
          </dl> : <p><UiText text="No measurements yet." /></p>}
        </section>
        <section className={styles.panel}>
          <h2><UiText text="Lighthouse performance" /></h2>
          {performance ? <dl className={styles.breakdown}>
            <div><dt><UiText text="Score" /></dt><dd>{number(performance.score)}</dd></div>
            <div><dt>LCP</dt><dd>{number(performance.lcp)} {performance.lcp !== null && 'ms'}</dd></div>
            <div><dt>CLS</dt><dd>{number(performance.cls)}</dd></div>
            <div><dt>TBT</dt><dd>{number(performance.tbt)} {performance.tbt !== null && 'ms'}</dd></div>
          </dl> : <p>{audit.measurementError || t('No measurements yet.')}</p>}
        </section>
      </div>
      {!!audit.findings.length && (
        <section className={styles.panel}>
          <h2><UiText text="Issues by severity" /></h2>
          <dl className={styles.breakdown}>
            {(['Critical', 'High', 'Medium', 'Low'] as const).map(severity => (
              <div key={severity}><dt>{t(severity)}</dt><dd>{number(audit.findings.filter(issue => issue.severity === severity).length)}</dd></div>
            ))}
          </dl>
        </section>
      )}
    </section>
  );
}
