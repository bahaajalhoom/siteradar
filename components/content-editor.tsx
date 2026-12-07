"use client";

import { useMemo, useState } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { draftLimits, reviewContentDraft, type SeoDraft } from "@/lib/content-editor";
import { blankBrief, unchecked, type ContentBrief } from "@/lib/content-handoff";
import { ContentBatchPlan } from "./content-batch-plan";
import { ContentBriefPanel, ContentHandoffPanel } from "./content-handoff";
import styles from "./content-editor.module.css";

const empty: SeoDraft = {title:"", description:"", topic:"", body:""};
type MetadataResult = ReturnType<typeof reviewContentDraft>["title"];

export function ContentEditor() {
  const { language } = useUiLanguage();
  const ar = language === "ar";
  const translate = (en: string, arabic: string) => ar ? arabic : en;
  const [draft, setDraft] = useState<SeoDraft>(empty);
  const [brief, setBrief] = useState(blankBrief);
  const [checks, setChecks] = useState(unchecked);
  function updateBrief<K extends keyof ContentBrief>(key:K, value:ContentBrief[K]) {
    setBrief(previous=>({...previous,[key]:value}));
    setChecks(unchecked);
  }
  const [copyMessage, setCopyMessage] = useState("");
  const result = useMemo(() => reviewContentDraft(draft), [draft]);
  const count = new Intl.NumberFormat(language);
  const hasDraft = !!Object.values(draft).some(value => value.trim());
  const hasBody = !!draft.body.trim();
  const update = (key: keyof SeoDraft, value: string) => {
    setChecks(unchecked);
    setDraft(saved => ({...saved,[key]:value.slice(0,draftLimits[key])}));
    if (copyMessage) setCopyMessage("");
  };
  async function copyDraft() {
    try {
      if (!navigator.clipboard) throw new Error();
      await navigator.clipboard.writeText([
        draft.title.trim() ? translate("Title tag", "عنوان الصفحة") + ": " + draft.title : "",
        draft.description.trim() ? translate("Meta description", "وصف الصفحة") + ": " + draft.description : "",
        draft.body,
      ].filter(Boolean).join("\n\n"));
      setCopyMessage(translate("Draft copied.", "تم نسخ المسودة."));
    } catch { setCopyMessage(translate("Could not copy. Select and copy the text manually.", "تعذّر النسخ. حدّد النص وانسخه يدويًا.")); }
  }
  const metadataHint = (field: MetadataResult) => {
    switch (field.state) {
      case "missing": return translate("Add this field for the preview.", "أضف هذا الحقل للمعاينة.");
      case "short": return translate("Short. Check that it gives enough context.", "قصير. تأكّد إنه يعطي سياق كافي.");
      case "long": return translate("Long. Check whether it can be tightened.", "طويل. شوف إذا ممكن تختصره.");
      case "within": return translate("Within the editor’s guide range.", "ضمن النطاق الإرشادي للمحرر.");
    }
  };
  const range = (field: MetadataResult) => translate(
    count.format(field.count) + " characters · guide " + count.format(field.min) + "–" + count.format(field.max),
    count.format(field.count) + " حرف · النطاق الإرشادي " + count.format(field.min) + "–" + count.format(field.max),
  );
  const jumps = result.headings.filter(item => item.skipsLevel).length;
  return (
    <main className={`public-container ${styles.container}`} lang={language} dir={ar ? "rtl" : "ltr"}>
      <header className={styles.hero}>
        <p className={styles.kicker}>SiteRadar / {translate("Writing tools","أدوات الكتابة")}</p>
        <h1>{translate("SEO Content Editor","محرر محتوى SEO")}</h1>
        <p>{translate("Draft a search title and description, then check your headings and sentence length as you write.",
          "اكتب عنوان البحث والوصف، وافحص العناوين وطول الجمل وإنت بتكتب.")}</p>
        <span className={styles.privacy}>{translate("Private by default. Your draft stays in this tab.", "خاص تلقائيًا. مسودتك بتضل في هاي الصفحة.")}</span>
      </header>
      <nav className={styles.workflowNav} aria-label={translate("Content workflow", "خطوات المحتوى")}>
        <a className="btn outline" href="#content-brief">{translate("1. Brief","١. الخطة")}</a>
        <a className="btn outline" href="#draft-heading">{translate("2. Draft and preview","٢. المسودة والمعاينة")}</a>
        <a className="btn outline" href="#editorial-review">{translate("3. Review and hand off","٣. المراجعة والتسليم")}</a>
      </nav>
      <ContentBriefPanel brief={brief} change={updateBrief}/>
      <div className={styles.grid}>
        <section className={styles.panel} aria-labelledby="draft-heading">
          <div className={styles.sectionHeader}>
            <h2 id="draft-heading">{translate("Your draft","مسودتك")}</h2>
            <button type="button" className={styles.secondary} disabled={!hasDraft} onClick={() => {
              setDraft(empty);
              setChecks(unchecked);
              setCopyMessage(translate("Draft cleared.", "تم مسح المسودة."));
            }}>{translate("Clear","مسح")}</button>
          </div>
          <label htmlFor="draft-title">{translate("Title tag","عنوان الصفحة")}</label>
          <input id="draft-title" dir="auto" value={draft.title} maxLength={draftLimits.title}
            aria-describedby="draft-title-hint" onChange={event => update("title", event.currentTarget.value)} />
          <p id="draft-title-hint" className={styles.hint}>{range(result.title)}</p>
          <label htmlFor="draft-description">{translate("Meta description","وصف الصفحة")}</label>
          <textarea id="draft-description" dir="auto" rows={3} value={draft.description} maxLength={draftLimits.description}
            aria-describedby="draft-description-hint" onChange={event => update("description", event.currentTarget.value)} />
          <p id="draft-description-hint" className={styles.hint}>{range(result.description)}</p>
          <label htmlFor="draft-topic">{translate("Target phrase (optional)","العبارة المستهدفة (اختياري)")}</label>
          <input id="draft-topic" dir="auto" value={draft.topic} maxLength={draftLimits.topic}
            onChange={event => update("topic", event.currentTarget.value)} />
          <label htmlFor="draft-body">{translate("Draft content","نص المسودة")}</label>
          <textarea id="draft-body" dir="auto" rows={12} value={draft.body} maxLength={draftLimits.body}
            aria-describedby="draft-body-hint" onChange={event => update("body", event.currentTarget.value)}
            placeholder={translate("# Main heading\n\nWrite or paste your draft here…","# العنوان الرئيسي\n\nاكتب نصك أو الصقه هون…")} />
          <p id="draft-body-hint" className={styles.hint}>{translate("Plain text or Markdown. Use #, ##, and ### to mark headings.", "نص عادي أو Markdown. استخدم # و## و### لتحديد العناوين.")}</p>
          <div className={styles.sectionHeader}>
            <button type="button" className="btn" disabled={!draft.body.trim() && !draft.title.trim() && !draft.description.trim()}
              onClick={() => void copyDraft()}>{translate("Copy draft","نسخ المسودة")}</button>
            <p className={styles.hint} role="status">{copyMessage}</p>
          </div>
        </section>
        <aside className={styles.stack} aria-label={translate("Live review","المراجعة المباشرة")}>
          <section className={styles.panel} aria-labelledby="preview-heading">
            <h2 id="preview-heading">{translate("Search snippet preview","معاينة مقتطف البحث")}</h2>
            <div className={styles.snippet}>
              <p dir="auto" className={styles.snippetTitle}>{draft.title.trim() || translate("Your title appears here","عنوانك بيظهر هون")}</p>
              <p dir="auto">{draft.description.trim() || translate("Your description appears here.","وصفك بيظهر هون.")}</p>
            </div>
            <p className={styles.hint}>{translate("Illustration only. Search engines may rewrite or truncate these fields.", "هذه معاينة توضيحية فقط. محركات البحث ممكن تغيّر العنوان والوصف أو تختصرهم.")}</p>
            <dl className={styles.guidance}>
              <div><dt>{translate("Title","العنوان")}</dt><dd>{metadataHint(result.title)}</dd></div>
              <div><dt>{translate("Description","الوصف")}</dt><dd>{metadataHint(result.description)}</dd></div>
            </dl>
          </section>
          <section className={styles.panel} aria-labelledby="review-heading">
            <h2 id="review-heading">{translate("Structure and readability","هيكل النص وسهولة القراءة")}</h2>
            <dl className={styles.metrics}>
              <div><dt>{translate("Prose words","كلمات المتن")}</dt><dd>{count.format(result.bodyWords)}</dd></div>
              <div><dt>{translate("Headings","العناوين")}</dt><dd>{count.format(result.headings.length)}</dd></div>
              <div><dt>{translate("Long sentences","الجمل الطويلة")}</dt><dd>{count.format(result.longSentenceCount)}</dd></div>
            </dl>
            {!hasBody ? <p className={styles.hint}>{translate("Add a draft to review its structure and sentences.", "أضف مسودة حتى تراجع هيكلها وجملها.")}</p>
              : result.headings.length ? <div>
                <p>{result.h1Count === 1
                  ? translate("One main heading detected.", "في عنوان رئيسي واحد.")
                  : result.h1Count ? translate("Multiple main headings detected. Review your outline.", "في أكثر من عنوان رئيسي. راجع ترتيبها.")
                    : translate("No main heading detected. Check where the page title belongs.", "ما في عنوان رئيسي في النص الملصوق. راجع مكان عنوان الصفحة.")}</p>
                {jumps > 0 && <p>{translate("Some headings skip a level. Check the marked lines in your outline.", "في عناوين بتتخطّى مستوى. راجع السطور المعلّمة.")}</p>}
                <details className={styles.disclosure}>
                  <summary>{translate("View outline","عرض ترتيب العناوين")}</summary>
                  <ol>
                    {result.headings.slice(0,30).map(heading => <li key={heading.line}>
                      <bdi>H{heading.level}</bdi> <span dir="auto">{heading.text}</span>
                      <small>{translate("Line","سطر")} {count.format(heading.line)}{heading.skipsLevel ? translate(" · skips a level"," · يتخطّى مستوى") : ""}</small>
                    </li>)}
                  </ol>
                  {result.headings.length > 30 && <p className={styles.hint}>{translate("Showing the first 30 headings.", "معروض أول ٣٠ عنوان.")}</p>}
                </details>
              </div> : <p className={styles.hint}>{translate("No Markdown headings detected. If this is plain text, outline checks are limited.", "ما لقينا عناوين Markdown. إذا هذا نص عادي، ما بنقدر نتحقق من ترتيب العناوين.")}</p>}
            {!!result.sentenceCount && <p className={styles.hint}>{translate("More than 24 words is a review cue, not a readability or ranking score.", "الجملة فوق ٢٤ كلمة بتستاهل مراجعة. هذا مقياس مساعد، مش درجة قراءة أو ترتيب.")}</p>}
            {!!result.longSentences.length && <details className={styles.disclosure}>
              <summary>{translate("Show sentences to review","عرض جمل للمراجعة")}</summary>
              <ol>{result.longSentences.map((sentence,index) => <li key={index}>
                <span dir="auto">{sentence.text.length > 330 ? sentence.text.slice(0,330) + "…" : sentence.text}</span>
                <small>{translate("Paragraph","فقرة")} {count.format(sentence.paragraph)} · {count.format(sentence.words)} {translate("words","كلمة")}</small>
              </li>)}</ol>
            </details>}
          </section>
          {result.topic && <section className={styles.panel} aria-labelledby="topic-heading">
            <h2 id="topic-heading">{translate("Target phrase check","فحص العبارة المستهدفة")}</h2>
            <dl className={styles.guidance}>
              {([
                [translate("Title","العنوان"),result.topic.title],
                [translate("Headings","العناوين"),result.topic.headings],
                [translate("Body","المتن"),result.topic.body],
              ] as const).map(([label, match]) => <div key={label}><dt>{label}</dt><dd>
                {match ? translate("Found","موجودة") : translate("Not found","مش موجودة")}
              </dd></div>)}
            </dl>
            <p className={styles.hint}>{translate("Checks phrase matches only, not synonyms, demand, or relevance. Don’t force words into your draft.", "بنطابق العبارة نفسها، مش المرادفات أو حجم البحث أو الصلة. مش لازم تحشرها بالنص.")}</p>
          </section>}
        </aside>
      </div>
      <ContentBatchPlan website={brief.website}/>
      <ContentHandoffPanel draft={draft} brief={brief} checks={checks} confirm={(key,value)=>setChecks(saved=>({...saved,[key]:value}))}/>
    </main>
  );
}
