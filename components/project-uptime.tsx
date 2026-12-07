"use client";

import { useEffect, useId, useState, type FormEvent } from 'react';
import { apiFetch } from '@/lib/api';
import { useUiLanguage } from './ui-language';
import styles from './project-uptime.module.css';

const periods = [15,30,60] as const;
type Period = typeof periods[number];
type Outcome = 'up' | 'http_error' | 'unavailable' | 'timeout';
type Sample = { at:string; outcome:Outcome; httpStatus:number|null; durationMs:number };
type Schedule = { enabled:boolean; minutes:Period|null; nextAt:string|null; samples:Sample[] };
type Control = {enabled:false} | {enabled:true;consent:true;minutes:Period};
type View = {type:'loading'|'offline'|'unauthorized'|'error'} | {type:'ready';schedule:Schedule};
type SaveProblem = 'generic' | 'conflict' | null;
const outcomes:readonly Outcome[] = ['up','http_error','unavailable','timeout'];
const isPeriod = (value:unknown): value is Period => typeof value === 'number' && periods.includes(value as Period);
const isDate = (value:unknown): value is string => typeof value === 'string' && value.length<=48 && Number.isFinite(Date.parse(value));
const isStatus = (value:unknown) => typeof value === 'number' && Number.isInteger(value) && value>=100 && value<=599;
function readSchedule(payload:unknown):Schedule|null {
  if (!payload || typeof payload!=='object' || !('data' in payload) || !payload.data || typeof payload.data!=='object') return null;
  const data=payload.data as Partial<Schedule>;
  if (typeof data.enabled!=='boolean' || !(data.minutes===null || isPeriod(data.minutes)) ||
    !(data.nextAt===null || isDate(data.nextAt)) || (data.enabled && !isPeriod(data.minutes)) ||
    !Array.isArray(data.samples) || data.samples.length>96 || !data.samples.every(sample =>
      sample && typeof sample==='object' && isDate(sample.at) && outcomes.includes(sample.outcome) &&
      (sample.httpStatus===null || isStatus(sample.httpStatus)) && Number.isFinite(sample.durationMs) && sample.durationMs>=0 &&
      (sample.outcome==='up' ? sample.httpStatus!==null && sample.httpStatus>=200 && sample.httpStatus<=299
        : sample.outcome==='http_error' ? sample.httpStatus!==null && (sample.httpStatus<200 || sample.httpStatus>299)
        : sample.httpStatus===null))) return null;
  return {...data,samples:[...data.samples].sort((a,b) => Date.parse(b.at)-Date.parse(a.at))} as Schedule;
}
function statusView(status:number):View {
  if ([404,405,501,503].includes(status)) return {type:'offline'};
  if ([401,403].includes(status)) return {type:'unauthorized'};
  return {type:'error'};
}

export function ProjectUptime({projectId}:{projectId:string}) {
  const {language}=useUiLanguage();
  const ar=language==='ar';
  const t=(en:string,arabic:string) => ar?arabic:en;
  const id=useId();
  const [view,setView]=useState<View>({type:'loading'});
  const [revision,refresh]=useState(0);
  const [minutes,setMinutes]=useState<Period>(30);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [saveProblem,setSaveProblem]=useState<SaveProblem>(null);
  const endpoint='/api/projects/'+encodeURIComponent(projectId)+'/uptime';
  const time=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});
  const number=new Intl.NumberFormat(language);
  const copy:Record<Outcome,string>={
    up:t('HTTP 2xx','استجابة HTTP من فئة 2xx'),
    http_error:t('HTTP response outside 2xx','استجابة HTTP خارج فئة 2xx'),
    unavailable:t('No response verified','لم يتم التحقق من استجابة'),
    timeout:t('Timed out','انتهت المهلة'),
  };

  function apply(schedule: Schedule) {
    if (schedule.minutes!==null) setMinutes(schedule.minutes);
    setConsent(false);
    setView({type:'ready',schedule});
  }
  useEffect(()=>{
    const controller=new AbortController();
    async function load() {
      try {
        const response=await apiFetch(endpoint,{signal:controller.signal,cache:'no-store'});
        if (controller.signal.aborted) return;
        if (!response.ok) {setView(statusView(response.status));return;}
        const schedule=readSchedule(await response.json());
        if (controller.signal.aborted) return;
        if (!schedule) {setView({type:'error'});return;}
        apply(schedule);
      } catch { if (!controller.signal.aborted) setView({type:'error'}); }
    }
    void load();
    return ()=>controller.abort();
  },[endpoint,revision]);

  async function save(control:Control) {
    if (busy || view.type!=='ready') return;
    setBusy(true);setSaveProblem(null);
    try {
      const response=await apiFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        cache:'no-store',body:JSON.stringify(control),signal:AbortSignal.timeout(15_000)});
      if (!response.ok) {
        if ([401,403,404,405,501,503].includes(response.status)) {setView(statusView(response.status));return;}
        setSaveProblem(response.status===409?'conflict':'generic');return;
      }
      const schedule=readSchedule(await response.json());
      if (!schedule) {setSaveProblem('generic');return;}
      apply(schedule);
    } catch {setSaveProblem('generic');}
    finally {setBusy(false);}
  }
  const refreshState=()=>{setView({type:'loading'});setSaveProblem(null);setConsent(false);refresh(value=>value+1);};
  function submit(event:FormEvent) {
    event.preventDefault();
    if (!consent || view.type!=='ready' || (view.schedule.enabled && view.schedule.minutes===minutes)) return;
    void save({enabled:true,consent:true,minutes});
  }
  const schedule=view.type==='ready'?view.schedule:null;
  const last=schedule?.samples[0];
  const ready=schedule && !busy && consent && (!schedule.enabled || schedule.minutes!==minutes);
  const renderSamples=(samples:Sample[])=> <div className={styles.scroll} tabIndex={0}
    aria-label={t('Scrollable uptime history','سجل التوفر قابل للتمرير')}>
    <table className={styles.table}>
      <thead><tr><th>{t('Observed at','وقت الرصد')}</th><th>{t('Result','النتيجة')}</th><th>{t('HTTP status','رمز HTTP')}</th><th>{t('Check duration','مدة الفحص')}</th></tr></thead>
      <tbody>{samples.map((sample,index)=><tr key={sample.at+'-'+index}>
        <td><time dateTime={sample.at}>{time.format(new Date(sample.at))}</time></td>
        <td><span className={styles.result} data-outcome={sample.outcome}>{copy[sample.outcome]}</span></td>
        <td>{sample.httpStatus===null?'—':number.format(sample.httpStatus)}</td>
        <td>{number.format(sample.durationMs)} <span>{t('ms','مللي ثانية')}</span></td>
      </tr>)}</tbody>
    </table>
  </div>;

  return <section className={`panel report-panel ${styles.panel}`} aria-labelledby={id+'-title'} lang={language} dir={ar?'rtl':'ltr'}>
    <div className={styles.header}>
      <div><h2 id={id+'-title'}>{t('Homepage uptime monitoring','مراقبة توفر الصفحة الرئيسية')}</h2>
        <p className={styles.note}>{t('Opt-in checks of the saved HTTPS homepage only. This does not check sign-in, checkout, or other pages.',
          'فحص اختياري يقتصر على الصفحة الرئيسية المحفوظة عبر HTTPS. ما بفحص تسجيل الدخول أو الدفع أو صفحات ثانية.')}</p></div>
      {view.type!=='loading' && <button type="button" className={styles.secondary} disabled={busy} onClick={refreshState}>{t('Refresh status','حدّث الحالة')}</button>}
    </div>
    {view.type==='loading' && <p role="status">{t('Checking availability…','بنتحقق من توفر المراقبة…')}</p>}
    {view.type==='offline' && <p role="status">{t('Uptime monitoring is unavailable on this deployment. Nothing is scheduled from here.',
      'مراقبة التوفر غير متاحة في هذا الإصدار. ما تم جدولة أي فحص من هنا.')}</p>}
    {view.type==='unauthorized' && <p role="status">{t('Sign in as the project owner to see uptime settings.',
      'سجّل الدخول بحساب مالك المشروع لعرض إعدادات توفر الموقع.')}</p>}
    {view.type==='error' && <p role="alert">{t('Could not load uptime monitoring. Refresh to try again.',
      'تعذّر تحميل مراقبة التوفر. حدّث الحالة للمحاولة من جديد.')}</p>}
    {schedule && <>
      <dl className={styles.summary}>
        <div><dt>{t('Schedule','الجدولة')}</dt><dd>{schedule.enabled?t('Enabled','مفعّلة'):t('Off','متوقفة')}</dd></div>
        <div><dt>{t('Last observed check','آخر فحص مرصود')}</dt><dd>{last?<><span className={styles.result} data-outcome={last.outcome}>{copy[last.outcome]}</span> · <time dateTime={last.at}>{time.format(new Date(last.at))}</time></>:t('No checks yet','لسه ما في فحوصات')}</dd></div>
        {schedule.enabled && schedule.nextAt && <div><dt>{t('Next scheduled check','الفحص المجدول القادم')}</dt><dd><time dateTime={schedule.nextAt}>{time.format(new Date(schedule.nextAt))}</time></dd></div>}
      </dl>
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor={id+'-minutes'}>{t('Check interval','الفاصل بين الفحوصات')}</label>
        <select id={id+'-minutes'} value={minutes} disabled={busy} onChange={event=>{
          const value=Number(event.currentTarget.value);
          if (isPeriod(value)) {setMinutes(value);setConsent(false);setSaveProblem(null);}
        }}>
          {periods.map(value=><option value={value} key={value}>{t('Every '+number.format(value)+' minutes','كل '+number.format(value)+' دقيقة')}</option>)}
        </select>
        <label className={styles.consent}>
          <input type="checkbox" required checked={consent} disabled={busy} onChange={event=>setConsent(event.currentTarget.checked)} />
          <span>{t('I own this homepage or have permission to schedule these checks.','أنا أملك الصفحة الرئيسية أو عندي إذن بجدولة فحصها.')}</span>
        </label>
        <div className={styles.actions}>
          <button type="submit" className="btn" disabled={!ready}>{busy?t('Saving…','جاري الحفظ…'):schedule.enabled?t('Save interval','احفظ الفاصل'):t('Enable uptime checks','فعّل فحص التوفر')}</button>
          {schedule.enabled && <button type="button" className={styles.secondary} disabled={busy} onClick={()=>void save({enabled:false})}>{t('Turn off uptime checks','أوقف فحص التوفر')}</button>}
        </div>
        {saveProblem && <p role="alert" className={styles.error}>{saveProblem==='conflict'
          ? t('Monitoring limit reached or this project is not eligible for uptime checks.','تم الوصول للحد الأقصى للمراقبة أو المشروع غير مؤهل.')
          : t('Could not confirm the settings were saved. Refresh before trying again.','ما قدرنا نتأكد إن الإعدادات انحفظت. حدّث الحالة قبل المحاولة.')}</p>}
      </form>
      {schedule.samples.length>0 && <div className={styles.history}>
        <h3>{t('Observed check history','سجل الفحوصات المرصودة')}</h3>
        <p className={styles.note}>{t('These are individual observations, not continuous uptime or a guarantee that the site is up now.',
          'هاي نتائج فحوصات منفصلة، مش قياس مستمر ولا تأكيد إن الموقع شغّال الآن.')}</p>
        {renderSamples(schedule.samples.slice(0,8))}
        {schedule.samples.length>8 && <details><summary>{t('Older checks','فحوصات أقدم')}</summary>{renderSamples(schedule.samples.slice(8))}</details>}
      </div>}
    </>}
  </section>;
}
