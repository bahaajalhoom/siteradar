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
  Info,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import type { Audit, AuditConfig } from "@/lib/types";
import { maxCrawlPages, maxCrawlDepth, maxUrlImportBytes, parseScanUrlList } from "@/lib/crawl-scope";
import {apiFetch} from "@/lib/api";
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
      toast.success(
        "Scan queued. Your report will update as pages are checked.",
      );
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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content scan-dialog">
          <Dialog.Close className="icon-btn modal-close" aria-label="Close">
            <X size={20} />
          </Dialog.Close>
          <div className="dialog-icon">
            <GlobeHemisphereWest size={26} />
          </div>
          <Dialog.Title>
            {initialConfig ? <UiText text={"Project scan settings"} /> : <UiText text={"See what search sees."} />}
          </Dialog.Title>
          <Dialog.Description>
            <UiText text={"Start with your website. We’ll turn the evidence into a clear plan."} />
          </Dialog.Description>
          <form onSubmit={submit}>
            <label>
              <UiText text={"Website URL"} />
              <input
                name="url"
                required
                placeholder="https://your-website.com"
                autoFocus
                maxLength={2048}
                defaultValue={initialConfig?.url ?? ""}
                readOnly={!!initialConfig}
              />
            </label>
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
            <label>
              <UiText text="Search city (optional)" />
              <input name="city" maxLength={100} defaultValue={initialConfig?.city ?? ""} />
            </label>
            <div className="form-grid">
              <label>
                <UiText text={"Device context"} />
                <select
                  name="device"
                  defaultValue={initialConfig?.device ?? "Mobile"}
                >
                  <option value={"Mobile"}><UiText text={"Mobile"} /></option>
                  <option value={"Desktop"}><UiText text={"Desktop"} /></option>
                </select>
              </label>
              <label>
                <UiText text={"Crawl limit"} />
                <input name="maxPages" type="number" min={0} max={maxCrawlPages} step={1}
                  required defaultValue={initialConfig?.maxPages ?? 5} />
                <small><UiText text="0 uses the worker limit." /></small>
              </label>
            </div>
            <label>
              <UiText text="Maximum click depth" />
              <input type="number" name="maxDepth" min={0} max={maxCrawlDepth} step={1}
                defaultValue={initialConfig?.maxDepth} placeholder={t("Optional")} />
            </label>
            <details open={initialConfig?.includeUrls?.length ? true : undefined}>
              <summary><UiText text="Scan specific URLs" /></summary>
              <label>
                <UiText text="Paste URLs or import a TXT or CSV file" />
                <textarea ref={urlList} name="includedUrls" rows={3}
                  defaultValue={initialConfig?.includeUrls?.join("\n")} />
              </label>
              <input type="file" accept=".txt,.csv,text/plain,text/csv" aria-label={t("Import URL list")}
                onChange={async event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  if (file.size > maxUrlImportBytes) { setError("URL import files must be 256 KiB or smaller."); return; }
                  const field = urlList.current;
                  try {
                    const content = await file.text();
                    if (field && field === urlList.current) field.value = content;
                    setError("");
                  } catch {
                    setError("The URL list could not be read.");
                  }
                }} />
              <small><UiText text="Up to 200 HTTPS URLs on this project. CSV uses the first column. A targeted scan follows the imported list." /></small>
            </details>
            <label>
              <UiText text="Lighthouse coverage" />
              <select name="performancePages" defaultValue={initialConfig?.performancePages ?? 1}>
                <option value="1"><UiText text="First page" /></option>
                <option value="5"><UiText text="Up to 5 measured pages" /></option>
                <option value="10"><UiText text="Up to 10 measured pages" /></option>
                <option value="25"><UiText text="Up to 25 measured pages" /></option>
                <option value="0"><UiText text="All eligible pages within worker limits" /></option>
              </select>
            </label>
            <label>
              <UiText text={"Keywords"} />{" "}
              <span className="optional">
                <UiText text={"optional · suggested from your pages when empty"} />
              </span>
              <textarea
                name="keywords"
                rows={2}
                placeholder={t("desk accessories, home office essentials")}
                defaultValue={initialConfig?.keywords.join("\n") ?? ""}
              />
            </label>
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
            <div className="notice">
              <Info size={18} />
              <p>
                Includes rendered-page checks, Lighthouse performance, and
                automated accessibility. Check saved keywords directly on Google.
                Automatic position checks are available when a search service is configured.
                Crawl time
                and resource safeguards still apply.
              </p>
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                name="authorized"
                required
                defaultChecked={initialConfig?.authorized ?? false}
              />
              <span><UiText text={"I own this website or have permission to audit it."} /></span>
            </label>
            <label className="check-label">
              <input type="checkbox" name="indexPublicBacklinks" defaultChecked={initialConfig?.indexPublicBacklinks ?? false} />
              <span><UiText text="Contribute public outbound links to the SiteRadar backlink index." /></span>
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
                  <ArrowRight size={18} />
                </>
              )}
            </button>
            <p className="form-foot">
              <ShieldCheck size={14} />
              <UiText text={"Public pages only. Respects robots.txt."} />
            </p>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
