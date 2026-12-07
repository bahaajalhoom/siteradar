"use client";
import { ToolInputGuide } from "@/components/tool-input-guide";

import { useState, type FormEvent } from 'react';
import { useUiLanguage } from '@/components/ui-language';
import { HtmlRepairError, previewHtmlRepair, repairLimits, type RepairIssue } from '@/lib/html-seo-repair';
import styles from './html-seo-repair.module.css';

const sample = '<!doctype html>\n<html>\n<head>\n  <title>Old sample title</title>\n  <meta name="description" content="Old description">\n</head>\n<body><main>Sample page</main></body>\n</html>';
type Repair = ReturnType<typeof previewHtmlRepair>;

export function HtmlSeoRepair() {
  const { language } = useUiLanguage();
  const ar = language === 'ar';
  const t = (en:string,arabic:string) => ar ? arabic : en;
  const [source,setSource] = useState('');
  const [title,setTitle] = useState('');
  const [description,setDescription] = useState('');
  const [preview,setPreview] = useState<Repair|null>(null);
  const [error,setError] = useState('');
  const clear = () => {setPreview(null);setError('');};
  function submit(event:FormEvent) {
    event.preventDefault();
    clear();
    try { setPreview(previewHtmlRepair(source,{title,description})); }
    catch (caught) {
      const copy:Record<RepairIssue,string> = {
        source:t('Paste HTML within the character limit.','الصق HTML ضمن الحد المسموح.'),
        changes:t('Add a replacement title or description.','أدخل عنوانًا أو وصفًا بديلًا.'),
        bounds:t('Use plain text within the field limits.','استخدم نصًا عاديًا ضمن حدود الحقول.'),
        head:t('Include an explicit opening and closing head tag.','لازم يتضمن المصدر وسمَي بداية ونهاية head.'),
        duplicate:t('Duplicate title, description, or metadata attributes. Fix the duplicates before applying a patch.',
          'في عنوان أو وصف أو خصائص مكررة. حلّ التكرار قبل تجهيز التعديل.'),
        placement:t('The metadata is outside the explicit head or its source range is unclear. No patch was made.',
          'البيانات خارج head أو موقعها غير واضح. ما عملنا تعديل.'),
        attribute:t('The metadata tag has ambiguous attribute formatting. No patch was made.','تنسيق خصائص الوسم غير واضح. ما عملنا تعديل.'),
      };
      setError(caught instanceof HtmlRepairError ? copy[caught.code] : t('Could not prepare the patch.','تعذّر تجهيز التعديل.'));
    }
  }
  function download() {
    if (!preview) return;
    const href = URL.createObjectURL(new Blob([preview.html],{type:'text/html;charset=utf-8'}));
    const a = document.createElement('a');
    a.href=href;a.download='siteradar-seo-patch.html';a.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  return <main className={`public-container ${styles.page}`} lang={language} dir={ar ? 'rtl' : 'ltr'}>
    <header className={styles.hero}>
      <p className={styles.kicker}>SiteRadar / {t('Repair tools','أدوات الإصلاح')}</p>
      <h1>{t('HTML SEO Patch Preview','معاينة إصلاح SEO في HTML')}</h1>
      <p>{t('Prepare an exact edit to a title or meta description using replacement text you supply.',
        'جهّز تعديلًا محددًا على العنوان أو وصف الصفحة باستخدام النص اللي بتحدده.')}</p>
      <p className={styles.notice}>{t('Preview only. Your HTML stays in this tab. Nothing is rendered, uploaded, or published.',
        'معاينة فقط. كود HTML بيضل في نفس التبويب. ما في تشغيل أو رفع أو نشر.')}</p>
    </header>
    <form className={styles.panel} onSubmit={submit}>
      <div className={styles.bar}>
        <h2>{t('Source and replacements','المصدر والنص البديل')}</h2>
        <button type="button" className={styles.secondary} onClick={() => {clear();setSource(sample);setTitle(t('New sample title','عنوان مثال جديد'));setDescription(t('A replacement description.','وصف بديل للصفحة.'));}}>
          {t('Load example','تحميل مثال')}
        </button>
      </div>
      <label>{t('Complete HTML source','مصدر HTML كامل')}
        <textarea dir="ltr" rows={12} maxLength={repairLimits.source} value={source}
          onChange={event => {clear();setSource(event.currentTarget.value);}} spellCheck={false} /></label>
      <div className={styles.fields}>
        <label>{t('Replacement title (optional)','العنوان البديل (اختياري)')}
          <input dir="auto" maxLength={repairLimits.title} value={title}
            onChange={event => {clear();setTitle(event.currentTarget.value);}} /></label>
        <label>{t('Replacement description (optional)','الوصف البديل (اختياري)')}
          <textarea dir="auto" rows={2} maxLength={repairLimits.description} value={description}
            onChange={event => {clear();setDescription(event.currentTarget.value);}} /></label>
      </div>
      <p className={styles.hint}>{t('Leave an unchanged field blank. The patch can add a missing tag inside an explicit head.',
        'خلّي الحقل اللي ما بدك تعدّله فاضي. الأداة ممكن تضيف وسمًا ناقصًا داخل head محدد.')}</p>
      <button type="submit" className="btn">{t('Preview patch','عاين التعديل')}</button>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </form>
    {preview && <section className={`${styles.panel} ${styles.result}`} aria-labelledby="seo-patch-result">
      <div className={styles.bar}>
        <h2 id="seo-patch-result">{t('Before and after','قبل وبعد')}</h2>
        <button type="button" className={styles.secondary} onClick={download}>{t('Download patched HTML','نزّل HTML بعد التعديل')}</button>
      </div>
      {(['title','description'] as const).map(key => {
        const change = preview.changes[key];
        return change && <article key={key} className={styles.fields} aria-label={key === 'title' ? t('Title changes','تعديلات العنوان') : t('Description changes','تعديلات الوصف')}>
          <div><h3>{t('Before','قبل')}</h3><p dir="auto">{change.before ?? t('Tag or value not present','الوسم أو القيمة مش موجودة')}</p></div>
          <div><h3>{t('After','بعد')}</h3><p dir="auto">{change.after}</p></div>
        </article>;
      })}
      <label>{t('Patched HTML source','مصدر HTML بعد التعديل')}
        <textarea readOnly rows={11} dir="ltr" spellCheck={false} value={preview.html} /></label>
      <p className={styles.hint}>{t('The download keeps the original page code, including any scripts. Review it before opening or deploying elsewhere.',
        'الملف بيحافظ على كود الصفحة الأصلي، بما فيه أي سكربتات. راجعه قبل ما تفتحه أو تنشره في مكان ثاني.')}</p>
    </section>}
  <ToolInputGuide tool="html" />
  </main>;
}
