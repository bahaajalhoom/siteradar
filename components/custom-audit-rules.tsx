"use client";
import { ToolInputGuide } from "@/components/tool-input-guide";

import { useRef, useState } from 'react';
import { useUiLanguage } from '@/components/ui-language';
import { exportAuditRules, importAuditRules, RuleInputError, ruleLimits, runHtmlAuditRules,
  type AttributeRule, type HtmlAuditRule } from '@/lib/custom-audit-rules';
import styles from './custom-audit-rules.module.css';

type DraftRule = {
  id: string; name: string; tag: string; attribute: string;
  mode: AttributeRule['mode'] | 'none'; value: string; min: string; max: string;
};
const emptyRule = (id: string): DraftRule => ({id,name:'',tag:'',attribute:'',mode:'none',value:'',min:'',max:''});
const readRule = (draft: DraftRule) => ({
  name: draft.name, tag: draft.tag,
  ...(draft.mode !== 'none' ? {attribute:{name:draft.attribute,mode:draft.mode,...(draft.mode === 'equals' ? {value:draft.value} : {})}} : {}),
  ...(draft.min !== '' ? {min:Number(draft.min)} : {}),
  ...(draft.max !== '' ? {max:Number(draft.max)} : {}),
});
const editRule = (rule: HtmlAuditRule): DraftRule => ({
  id:crypto.randomUUID(), name:rule.name,tag:rule.tag,attribute:rule.attribute?.name ?? '',
  mode:rule.attribute?.mode ?? 'none',value:rule.attribute?.value ?? '',
  min:rule.min?.toString() ?? '',max:rule.max?.toString() ?? '',
});
const exampleRule: DraftRule = {id:'start', name:'', tag:'img', attribute:'alt', mode:'missing', value:'', min:'', max:'0'};

export function CustomAuditRules() {
  const { language } = useUiLanguage();
  const ar = language === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const number = new Intl.NumberFormat(language);
  const [rules, setRules] = useState<DraftRule[]>([exampleRule]);
  const starterName = t('Images without an alt attribute','صور بدون خاصية alt');
  const [html, setHtml] = useState('');
  const [results, setResults] = useState<ReturnType<typeof runHtmlAuditRules> | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  function resetFeedback() { setResults(null); setError(''); setMessage(''); }
  function update(id: string, changes: Partial<DraftRule>) {
    setRules(current => current.map(row => row.id === id ? {...row,...(row === exampleRule ? {name:starterName} : {}),...changes} : row));
    resetFeedback();
  }
  function problem(value: unknown) {
    setMessage('');
    if (!(value instanceof RuleInputError)) { setError(t('The check could not be completed.','تعذّر تنفيذ الفحص.')); return; }
    const errors = {
      empty_rules:t('Add at least one rule.','أضف قاعدة واحدة على الأقل.'),
      bad_format:t('Choose a valid version 1 JSON file with rules only.','اختر ملف JSON صالحًا من الإصدار ١ يحتوي على القواعد فقط.'),
      too_many_rules:t('A rule set can contain up to 30 rules.','الحد الأقصى ٣٠ قاعدة.'),
      invalid_rule:t('Enter a name, a simple tag (or *), and a valid attribute if enabled.','أدخل الاسم ووسمًا بسيطًا (أو *) واسم خاصية صالحًا إذا اخترتها.'),
      invalid_bounds:t('Enter a minimum or maximum count. Use whole numbers up to 100,000 and keep minimum ≤ maximum.','حدّد عددًا أدنى أو أقصى. استخدم أعدادًا صحيحة حتى ١٠٠٬٠٠٠، ويكون الحد الأدنى أقل من أو يساوي الأعلى.'),
      invalid_html:t('Paste HTML source that contains at least one element and is within the character limit.','الصق مصدر HTML ضمن الحد المسموح.'),
    };
    setError((value.index === undefined ? '' : t('Rule ','القاعدة ') + number.format(value.index + 1) + ': ') + errors[value.code]);
  }
  const normalizedRules = () => rules.map(row => readRule(
    row === exampleRule ? {...row,name:starterName} : row));
  function run(event: React.FormEvent) {
    event.preventDefault();
    resetFeedback();
    try { setResults(runHtmlAuditRules(html, normalizedRules())); }
    catch (caught) { problem(caught); }
  }
  function save() {
    setError(''); setMessage('');
    try {
      const data = exportAuditRules(normalizedRules());
      const url = URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const link = document.createElement('a');
      link.href = url; link.download = 'siteradar-custom-rules.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      setMessage(t('Rules exported, without the HTML.','تم تصدير القواعد بدون كود HTML.'));
    } catch (caught) { problem(caught); }
  }
  async function importFile(file: File) {
    try {
      if (file.size > ruleLimits.json) throw new RuleInputError('bad_format');
      const imported = importAuditRules(await file.text());
      resetFeedback();
      setRules(imported.map(editRule));
      setMessage(t('Rules imported. Nothing has been run yet.','تم استيراد القواعد. لسه ما تم تشغيل أي فحص.'));
    } catch (caught) { problem(caught); }
  }
  const range = (min?: number, max?: number) => min !== undefined && max !== undefined
    ? min === max ? number.format(min) : number.format(min) + '–' + number.format(max)
    : min !== undefined ? '≥ ' + number.format(min) : '≤ ' + number.format(max ?? 0);
  return (
    <main className={`public-container ${styles.page}`} lang={language} dir={ar ? 'rtl' : 'ltr'}>
      <header className={styles.hero}>
        <p className={styles.kicker}>SiteRadar / {t('Audit tools','أدوات التدقيق')}</p>
        <h1>{t('Custom Audit Rules','قواعد تدقيق مخصّصة')}</h1>
        <p>{t('Set element counts for HTML you paste. Check tags, attributes, and exact attribute values.',
          'حدّد عدد العناصر المتوقع في كود HTML اللي بتلصقه. افحص الوسوم والخصائص وقيمها المطابقة.')}</p>
        <p className={styles.privacy}>{t('Source only. Everything runs in this tab. No scripts, network requests, or live-page checks.',
          'المصدر الملصوق فقط. كل شي بيشتغل في التبويب. بدون تشغيل سكربتات أو طلبات شبكة أو فحص مباشر للموقع.')}</p>
      </header>
      <form onSubmit={run} className={styles.grid}>
        <section className={styles.panel} aria-labelledby="rule-source-title">
          <h2 id="rule-source-title">{t('1. Paste HTML source','١. الصق مصدر HTML')}</h2>
          <label htmlFor="rule-source">{t('HTML source','مصدر HTML')}</label>
          <textarea id="rule-source" dir="ltr" rows={14} spellCheck={false} maxLength={ruleLimits.html} value={html}
            aria-describedby="rule-source-help" placeholder={'<img src="photo.jpg" alt="Description">'}
            onChange={event => {setHtml(event.currentTarget.value);resetFeedback();}} />
          <p id="rule-source-help" className={styles.hint}>{number.format(html.length)} / {number.format(ruleLimits.html)} {t('characters','حرف')}</p>
          <p className={styles.hint}>{t('JavaScript-rendered elements and inherited attributes are not checked.','العناصر اللي بيضيفها JavaScript والخصائص الموروثة مش ضمن الفحص.')}</p>
        </section>
        <section className={styles.panel} aria-labelledby="rule-rule-title">
          <div className={styles.bar}>
            <h2 id="rule-rule-title">{t('2. Set your rules','٢. اضبط قواعدك')}</h2>
            <button type="button" className={styles.button} disabled={rules.length >= ruleLimits.rules}
              onClick={() => {setRules(list => [...list,emptyRule(crypto.randomUUID())]);resetFeedback();}}>{t('Add rule','أضف قاعدة')}</button>
          </div>
          {rules.map((rule,index) => <fieldset key={rule.id} className={styles.rule}>
            <legend>{t('Rule ','القاعدة ')}{number.format(index+1)}</legend>
            <div className={styles.fields}>
              <label>{t('Rule name','اسم القاعدة')}
                <input dir="auto" maxLength={ruleLimits.name} value={rule === exampleRule ? starterName : rule.name}
                  onChange={event => update(rule.id,{name:event.currentTarget.value})} /></label>
              <label>{t('Tag (or *)','الوسم (أو *)')}
                <input dir="ltr" maxLength={64} value={rule.tag} placeholder="img" onChange={event => update(rule.id,{tag:event.currentTarget.value})} /></label>
              <label>{t('Attribute condition','شرط الخاصية')}
                <select value={rule.mode} onChange={event => update(rule.id,{mode:event.currentTarget.value as DraftRule['mode']})}>
                  <option value="none">{t('Any attribute state','بدون شرط خاصية')}</option>
                  <option value="present">{t('Attribute present','الخاصية موجودة')}</option>
                  <option value="missing">{t('Attribute missing','الخاصية غير موجودة')}</option>
                  <option value="equals">{t('Attribute equals value','قيمة الخاصية تطابق')}</option>
                </select></label>
              {rule.mode !== 'none' && <label>{t('Attribute name','اسم الخاصية')}
                <input dir="ltr" maxLength={64} placeholder="alt" value={rule.attribute} onChange={event => update(rule.id,{attribute:event.currentTarget.value})} /></label>}
              {rule.mode === 'equals' && <label>{t('Exact value (can be empty)','القيمة المطابقة (ممكن تكون فاضية)')}
                <input dir="auto" maxLength={ruleLimits.value} value={rule.value} onChange={event => update(rule.id,{value:event.currentTarget.value})} /></label>}
              <label>{t('Minimum count','الحد الأدنى')}
                <input type="number" min={0} max={ruleLimits.count} step={1} value={rule.min} onChange={event => update(rule.id,{min:event.currentTarget.value})} /></label>
              <label>{t('Maximum count','الحد الأقصى')}
                <input type="number" min={0} max={ruleLimits.count} step={1} value={rule.max} onChange={event => update(rule.id,{max:event.currentTarget.value})} /></label>
            </div>
            <button type="button" className={styles.linkButton} disabled={rules.length === 1}
              aria-label={t('Remove rule ','احذف القاعدة ') + number.format(index+1)}
              onClick={() => {setRules(list => list.filter(item => item.id !== rule.id));resetFeedback();}}>{t('Remove','حذف')}</button>
          </fieldset>)}
          <div className={styles.bar}>
            <button type="submit" className="btn">{t('Run checks','شغّل الفحوصات')}</button>
            <button type="button" className={styles.button} onClick={save}>{t('Export rules','تصدير القواعد')}</button>
            <button type="button" className={styles.button} onClick={() => fileInput.current?.click()}>{t('Import rules','استيراد القواعد')}</button>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
              if (file) void importFile(file);
            }} />
          </div>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <p className={styles.hint} role="status">{message}</p>
        </section>
        {results && <section className={`${styles.panel} ${styles.results}`} aria-labelledby="rule-results-title">
          <h2 id="rule-results-title">{t('Results for this pasted source','نتائج المصدر الملصوق')}</h2>
          <p className={styles.hint} role="status">{number.format(results.filter(row => row.passed).length)} / {number.format(results.length)} {t('rules passed','قاعدة اجتازت الفحص')}</p>
          <ul>{results.map((row,index) => <li key={index}>
            <strong dir="auto">{row.name}</strong>
            <span>{t('Matches','مطابقات')}: <bdi>{number.format(row.count)}</bdi></span>
            <span>{t('Expected','المتوقع')}: <bdi>{range(row.min,row.max)}</bdi></span>
            <span data-pass={row.passed} className={styles.resultBadge}>{row.passed ? t('Passed','اجتازت') : t('Outside range','خارج النطاق')}</span>
          </li>)}</ul>
        </section>}
      </form>
  <ToolInputGuide tool="custom" />
    </main>
  );
}
