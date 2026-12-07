"use client";
import { showAiVisibility } from "@/lib/release-flags";
import { UiText, useUiLanguage } from '@/components/ui-language';
import { useEffect, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  X,
  ArrowRight,
  GlobeHemisphereWest,
  ShieldCheck,
  SpinnerGap,
  CaretDown,
  DeviceMobile,
  Desktop,
  SlidersHorizontal,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import type { Audit, AuditConfig } from "@/lib/types";
import { maxCrawlPages, maxCrawlDepth, maxUrlImportBytes, parseScanUrlList } from "@/lib/crawl-scope";
import {apiFetch} from "@/lib/api";
import styles from "./new-audit.module.css";
export function NewAudit({
  open,
  onOpenChange,
  onCreated,
  initialConfig,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (a: Audit) => void;
  initialConfig?: AuditConfig;
}) {
  const { t, language } = useUiLanguage();
  const ar = language === "ar";
  const local = (en:string, arabic:string) => ar ? arabic : en;
  const [searchSetup, setSearchSetup] = useState<{ supported: boolean; connected: boolean; platform: boolean } | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setSearchSetup(null);
    void apiFetch("/api/integrations", { signal: controller.signal })
      .then(async response => {
        const data = response.ok ? (await response.json()).data : null;
        if (!controller.signal.aborted) setSearchSetup({ supported: data?.googleAiMode === true, connected: data?.personalSerpapi === true, platform: data?.platformAi === true });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSearchSetup({ supported: false, connected: false, platform: false });
      });
    return () => controller.abort();
  }, [open]);
  const urlList = useRef<HTMLTextAreaElement>(null);
  const urlInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const fd = new FormData(event.currentTarget);
    try {
      const raw = String(fd.get("url")).trim();
      const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const origin = new URL(url).origin;
      const included = parseScanUrlList(String(fd.get("includedUrls") ?? ""), origin);
      const depth = String(fd.get("maxDepth") ?? "");
      const keywords = String(fd.get("keywords") ?? "").split(/[\n,]/).map(x => x.trim()).filter(Boolean);
      const extractedUnchanged = initialConfig?.keywordSource === "extracted"
        && keywords.length === initialConfig.keywords.length
        && keywords.every((keyword, index) => keyword === initialConfig.keywords[index]);
      const trackGoogleAiMode = showAiVisibility && searchSetup?.supported && searchSetup?.connected && fd.get("trackGoogleAiMode") === "on";
      if (trackGoogleAiMode && (!keywords.length || extractedUnchanged)) {
        throw new Error(ar ? "أدخل أو عدّل عبارة بحث بنفسك لتفعيل Google AI Mode." : "Enter or edit at least one search phrase yourself to enable Google AI Mode.");
      }
      const response = await apiFetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          country: fd.get("country"),
          city: String(fd.get("city") ?? "").trim() || undefined,
          language: fd.get("language"),
          device: fd.get("device"),
          maxPages: Number(fd.get("maxPages")),
          maxDepth: !included.length && depth ? Number(depth) : undefined,
          includeUrls: included.length ? included : undefined,
          performancePages: Number(fd.get("performancePages")),
          indexPublicBacklinks: fd.get("indexPublicBacklinks") === "on",
          keywords,
          ...(searchSetup?.supported ? {
            trackGoogleAiMode: showAiVisibility ? !!trackGoogleAiMode : initialConfig?.trackGoogleAiMode,
            keywordSource: extractedUnchanged ? "extracted" : keywords.length ? "provided" : undefined,
          } : {}),
          ...(searchSetup?.platform ? { trackPlatformAi: showAiVisibility ? fd.get("trackPlatformAi") === "on" : initialConfig?.trackPlatformAi,
            keywordSource: extractedUnchanged ? "extracted" : keywords.length ? "provided" : undefined,
          } : {}),
          authorized: fd.get("authorized") === "on",
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Could not start scan.");
      onCreated(result.data);
      onOpenChange(false);
      toast.success(local("Scan queued. Your report will update as pages are checked.","انضاف الفحص لقائمة الانتظار. التقرير بيتحدّث مع فحص الصفحات."));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not reach the server. Try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog.Root open={open} onOpenChange={value=>{if(!value)setError("");onOpenChange(value);}}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`dialog-content scan-dialog ${styles.dialog}`} lang={language} dir={ar?"rtl":"ltr"}
          onOpenAutoFocus={event=>{
            if(!initialConfig && urlInput.current && matchMedia("(pointer: fine) and (min-width: 481px)").matches){
              event.preventDefault();urlInput.current.focus();
            }
          }}>
          <header className={styles.header}>
            <span className={styles.mark}><GlobeHemisphereWest size={24} weight="duotone" aria-hidden="true" /></span>
            <div>
              <span className={styles.eyebrow}>{local("SITERADAR AUDIT","فحص SITERADAR")}</span>
              <Dialog.Title>{initialConfig ? <UiText text="Project scan settings" /> : local("Set up your website audit","جهّز فحص موقعك")}</Dialog.Title>
              <Dialog.Description>{local("Choose the website and search context. You can fine-tune the scan below.","حدد الموقع وسياق البحث. باقي الإعدادات اختيارية.")}</Dialog.Description>
            </div>
            <Dialog.Close className={styles.close} aria-label={local("Close","إغلاق")}>
              <X size={21} aria-hidden="true" />
            </Dialog.Close>
          </header>
          <form className={styles.form} onSubmit={submit} onInvalidCapture={event=>{
            let parent=event.target instanceof Element?event.target.parentElement:null;
            while(parent && parent!==event.currentTarget) {
              if(parent instanceof HTMLDetailsElement) parent.open=true;
              parent=parent.parentElement;
            }
          }}>
            <div className={styles.body}>
              <label className={styles.field}>
                <UiText text="Website URL" />
                <input ref={urlInput} name="url" required inputMode="url" spellCheck={false} dir="ltr"
                  placeholder="https://example.com" maxLength={2048}
                  defaultValue={initialConfig?.url ?? ""} readOnly={!!initialConfig}/>
              </label>
              <fieldset className={styles.device}>
                <legend><UiText text="Device context" /></legend>
                <div className={styles.deviceOptions}>
                  {([["Mobile",DeviceMobile],["Desktop",Desktop]] as const).map(([device,DeviceIcon])=>{
                    return <label key={device}><input type="radio" name="device" value={device} defaultChecked={(initialConfig?.device??"Mobile")===device}/>
                      <span><DeviceIcon size={19} aria-hidden="true"/><UiText text={device}/></span>
                    </label>;
                  })}
                </div>
              </fieldset>
            <div className="form-grid">
              <label>
                <UiText text={"Target country"} />
                <select
                  name="country"
                  defaultValue={initialConfig?.country ?? "United States"}
                >
                  <option value={"United States"}><UiText text={"United States"} /></option>
                  <option value={"United Kingdom"}><UiText text={"United Kingdom"} /></option>
                  <option value={"Israel"}><UiText text={"Israel"} /></option>
                  <option value={"Saudi Arabia"}><UiText text={"Saudi Arabia"} /></option>
                  <option value={"United Arab Emirates"}><UiText text={"United Arab Emirates"} /></option>
                  <option value={"Germany"}><UiText text={"Germany"} /></option>
                </select>
              </label>
              <label>
                <UiText text={"Content language"} />
                <select
                  name="language"
                  defaultValue={initialConfig?.language ?? "English"}
                >
                  <option value={"English"}><UiText text={"English"} /></option>
                  <option value={"Arabic"}><UiText text={"Arabic"} /></option>
                  <option value={"Hebrew"}><UiText text={"Hebrew"} /></option>
                  <option value={"German"}><UiText text={"German"} /></option>
                </select>
              </label>
            </div>
            <div className={styles.options}>
              <details className={styles.option} open={initialConfig?.includeUrls?.length ? true : undefined}>
                <summary><SlidersHorizontal size={19} aria-hidden="true"/><span>
                  <strong>{local("Crawl & performance","الزحف والأداء")}</strong>
                  <small>{local("Page limit, specific URLs and Lighthouse","حد الصفحات، روابط محددة وLighthouse")}</small>
                </span><CaretDown className={styles.caret} size={15} aria-hidden="true"/></summary>
                <div className={styles.optionBody}>
                  <div className="form-grid">
                    <label><UiText text="Crawl limit" />
                      <input name="maxPages" type="number" min={0} max={maxCrawlPages} step={1}
                        required defaultValue={initialConfig?.maxPages ?? 5}/>
                      <small><UiText text="0 uses the worker limit." /></small>
                    </label>
                    <label><UiText text="Maximum click depth" />
                      <input type="number" name="maxDepth" min={0} max={maxCrawlDepth} step={1}
                        defaultValue={initialConfig?.maxDepth} placeholder={t("Optional")} />
                    </label>
                  </div>
                  <label className={styles.field}><UiText text="Lighthouse coverage"/>
                    <select name="performancePages" defaultValue={initialConfig?.performancePages ?? 1}>
                      <option value="1"><UiText text="First page"/></option>
                      <option value="5"><UiText text="Up to 5 measured pages"/></option>
                      <option value="10"><UiText text="Up to 10 measured pages"/></option>
                      <option value="25"><UiText text="Up to 25 measured pages"/></option>
                      <option value="0"><UiText text="All eligible pages within worker limits"/></option>
                    </select>
                  </label>
                  <details className={styles.targeted} open={initialConfig?.includeUrls?.length ? true : undefined}>
                    <summary><UiText text="Scan specific URLs"/></summary>
                    <label className={styles.field}><UiText text="Paste URLs or import a TXT or CSV file"/>
                      <textarea ref={urlList} name="includedUrls" dir="ltr" rows={3} defaultValue={initialConfig?.includeUrls?.join("\n")}/>
                    </label>
                    <input type="file" accept=".txt,.csv,text/plain,text/csv" aria-label={t("Import URL list")}
                      onChange={async event=>{
                        const file=event.currentTarget.files?.[0];
                        event.currentTarget.value="";
                        if(!file)return;
                        if(file.size>maxUrlImportBytes){setError(local("URL import files must be 256 KiB or smaller.","حجم ملف الروابط لازم يكون 256 كيلوبايت أو أقل."));return;}
                        const field=urlList.current;
                        try{
                          const content=await file.text();
                          if(field&&field===urlList.current)field.value=content;
                          setError("");
                        }catch{setError(local("The URL list could not be read.","تعذّرت قراءة ملف الروابط."));}
                      }}/>
                    <small><UiText text="Up to 200 HTTPS URLs on this project. CSV uses the first column. A targeted scan follows the imported list."/></small>
                  </details>
                  <label className="check-label">
                    <input type="checkbox" name="indexPublicBacklinks" defaultChecked={initialConfig?.indexPublicBacklinks??false}/>
                    <span><UiText text="Contribute public outbound links to the SiteRadar backlink index."/></span>
                  </label>
                </div>
              </details>
              <details className={styles.option}>
                <summary><MagnifyingGlass size={19} aria-hidden="true"/><span>
                  <strong>{local("Keywords & city","الكلمات المفتاحية والمدينة")}</strong>
                  <small>{local("Optional search settings","إعدادات بحث اختيارية")}</small>
                </span><CaretDown className={styles.caret} size={15} aria-hidden="true"/></summary>
                <div className={styles.optionBody}>
                  <label className={styles.field}><UiText text="Search city (optional)"/>
                    <input name="city" maxLength={100} defaultValue={initialConfig?.city??""}/>
                  </label>
                  <label className={styles.field}><UiText text="Keywords"/>
                    <textarea name="keywords" rows={2} placeholder={local("Example: website audit, SEO tools","مثال: فحص المواقع، أدوات SEO")}
                      defaultValue={initialConfig?.keywords.join("\n")??""}/>
                    <small><UiText text="optional · suggested from your pages when empty"/></small>
                  </label>
                </div>
              </details>
            </div>
            {showAiVisibility && searchSetup?.platform && <label className="check-label">
              <input type="checkbox" name="trackPlatformAi" defaultChecked={!!initialConfig?.trackPlatformAi} />
              <span>
                <strong>{ar ? "قياس ظهور AI عبر SiteRadar" : "Measure AI visibility through SiteRadar"}</strong><br />
                {ar ? "بدون مفتاح منك. بنرسل عبارة بحث عامة أو نطاقك لمحركات الـAPI المفعّلة على SiteRadar. النتيجة من الـAPI، مش من تطبيقات الدردشة." : "No key needed from you. SiteRadar sends a public query or your domain to its enabled AI APIs. Samples are API results, not consumer chat results."}
              </span>
            </label>}
            {showAiVisibility && searchSetup?.supported && <label className="check-label">
              <input type="checkbox" name="trackGoogleAiMode" disabled={!searchSetup.connected}
                defaultChecked={!!initialConfig?.trackGoogleAiMode && searchSetup.connected} />
              <span>
                <strong>{ar ? "افحص Google AI Mode مع التدقيق" : "Check Google AI Mode with this audit"}</strong>
                <br />
                {searchSetup.connected
                  ? ar ? "لأول عبارتي بحث تدخلهم. حتى رصيدين من SerpApi لكل فحص، بما فيه إعادة الفحص من MCP." : "Uses the first two phrases entered and up to two SerpApi credits per run, including reruns through MCP."
                  : ar ? "وصّل مفتاح SerpApi من صفحة التكاملات لتفعيل القياس." : "Connect your personal SerpApi key in Integrations to enable this check."}
              </span>
            </label>}
            </div>
            <footer className={styles.footer}>
              <label className={styles.permission}>
                <input type="checkbox" name="authorized" required defaultChecked={initialConfig?.authorized??false}/>
                <span><UiText text="I own this website or have permission to audit it."/></span>
              </label>
            {error && (
              <p role="alert" className="form-error">
                {t(error)}
              </p>
            )}
            <button
              className="btn primary full"
              disabled={pending}
              type="submit"
            >
              {pending ? (
                <>
                  <SpinnerGap className="spin" size={18} />
                  <UiText text={"Starting scan…"} />
                </>
              ) : (
                <>
                  <UiText text={"Start website audit"} />
                  <ArrowRight className={styles.arrow} size={18} aria-hidden="true" />
                </>
              )}
            </button>
            <p className={styles.note}>
              <ShieldCheck size={14} />
              <UiText text={"Public pages only. Respects robots.txt."} />
            </p>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
