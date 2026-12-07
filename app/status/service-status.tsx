"use client";
import { useEffect, useRef, useState } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { checkServiceHealth, type ServiceHealth } from "@/lib/service-health";
import styles from "./status.module.css";

export function ServiceStatus() {
  const {language}=useUiLanguage();
  const t=(en:string,ar:string)=>language==="ar"?ar:en;
  const [result,setResult]=useState<ServiceHealth|null>(null);
  const [checking,setChecking]=useState(true);
  const live=useRef<AbortController|null>(null);
  async function run() {
    live.current?.abort();
    const current=new AbortController();
    live.current=current;
    setChecking(true);
    const next=await checkServiceHealth(current.signal);
    if (current.signal.aborted || live.current!==current) return;
    setResult(next);
    setChecking(false);
  }
  useEffect(()=>{
    run();
    return ()=>live.current?.abort();
  },[]);

  const state=checking?"checking":result?.state??"unreachable";
  const label={
    checking:t("Checking the API…","جاري فحص الـAPI…"),
    responding:t("API responded","الـAPI استجاب"),
    http:t("API returned an HTTP error","رجع الـAPI خطأ HTTP"),
    unexpected:t("Unexpected health response","ردّ فحص الصحة غير متوقّع"),
    timeout:t("No response within six seconds","ما وصل رد خلال ست ثوانٍ"),
    unreachable:t("Could not check from this browser","تعذّر الفحص من هالمتصفح"),
  }[state];
  const detail={
    checking:t("Waiting for the public health endpoint.","بانتظار نقطة فحص الصحة العامة."),
    responding:t("The public health endpoint returned the expected response.","نقطة فحص الصحة العامة رجّعت الرد المتوقّع."),
    http:t("The endpoint answered but did not pass this check.","نقطة الفحص ردّت، لكن ما اجتازت التحقق."),
    unexpected:t("This response does not confirm the SiteRadar API is responding normally.","هذا الرد لا يؤكد إن الـAPI استجاب بالشكل المتوقع."),
    timeout:t("Your connection, the network path, or the API may be slow. This does not prove a widespread outage.","قد يكون البطء من اتصالك أو الشبكة أو الـAPI. النتيجة لا تثبت وجود عطل عام."),
    unreachable:t("Your connection, browser policy, or the service may be blocking the check. This does not prove a widespread outage.","ممكن اتصالك أو سياسة المتصفح أو الخدمة تمنع الفحص. النتيجة لا تثبت وجود عطل عام."),
  }[state];
  return <main className={`public-container ${styles.main}`}>
    <div className="public-page-title">
      <h1>{t("Service status","حالة الخدمة")}</h1>
      <p>{t("Check whether the SiteRadar API responds from this browser, right now.","افحص إذا الـAPI تبع SiteRadar بيرد من هالمتصفح الآن.")}</p>
    </div>
    <section className={styles.card} aria-labelledby="status-endpoint">
      <h2 id="status-endpoint">{t("SiteRadar API","واجهة SiteRadar API")}</h2>
      <div role="status" aria-live="polite" aria-atomic="true">
        <p className={styles.badge} data-state={state}>{label}{!checking&&result?.state==="http"&&` (HTTP ${result.status})`}</p>
        <p>{detail}</p>
        {!checking&&result&&<p>{t("Checked at:","وقت الفحص:")}{" "}
          <time dateTime={result.checkedAt} dir="ltr">{result.checkedAt.slice(0,19).replace("T"," ")} UTC</time></p>}
      </div>
      <button type="button" className="btn primary" disabled={checking} onClick={run}>
        {t("Check again","أعد الفحص")}
      </button>
    </section>
    <p className={styles.scope}>{t(
      "This page checks one public endpoint without your account. It does not test scans, queues, sign-in, or data providers. No uptime history or SLA is measured.",
      "الصفحة بتفحص نقطة عامة واحدة بدون حسابك. ما بتختبر الفحوصات ولا طوابير المهام ولا تسجيل الدخول ولا مزودي البيانات. ما في قياس لتاريخ التوفّر أو SLA.",
    )}</p>
  </main>;
}
