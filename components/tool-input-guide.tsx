"use client";
import Link from "next/link";
import { useUiLanguage } from "./ui-language";

type Text=readonly [string,string];
const guides={
  gap:{
    title:["Use the same scope for both lists","استخدم نفس النطاق للقائمتين"],
    body:["Compare topics that serve the same audience and level of detail. Use actual page titles or a reviewed topic list rather than rankings. If a competitor-only topic is useful, check whether an existing page can answer it before planning a new page.","قارن مواضيع تخاطب نفس الجمهور وبنفس مستوى التفاصيل. اعتمد على عناوين صفحات فعلية أو قائمة راجعتها بدل الترتيب. إذا لقيت موضوع مناسب عند منافس، شوف إذا صفحة عندك بتقدر تغطيه قبل ما تنشئ صفحة جديدة."],
    href:"/docs/content-and-topics/",
  },
  custom:{
    title:["Start with one measurable rule","ابدأ بقاعدة واحدة قابلة للقياس"],
    body:["Paste the HTML you want to review. For example, use an H1 count with a minimum and maximum of one if that is your template convention. A failed custom rule means its count was outside your thresholds, not that Google penalized the page.","الصق HTML اللي بدك تراجعه. مثلًا حط الحد الأدنى والأعلى لـH1 على واحد إذا هذي قاعدة القالب عندك. فشل قاعدة خاصة يعني العدد خارج حدودك، مش إن Google عاقب الصفحة."],
    href:"/docs/technical-review-tools/",
  },
  product:{
    title:["Match the markup to the product page","طابق الترميز مع صفحة المنتج"],
    body:["Use JSON-LD from the exact product or variant you sell. Compare its price, currency and stock with what a buyer can see. If you change the source, check the published page afterward; a clean paste does not establish rich-result eligibility.","استخدم JSON-LD من نفس المنتج أو النسخة اللي بتبيعها. قارن السعر والعملة والتوفّر مع اللي الزبون بشوفه. إذا عدّلت المصدر، راجع الصفحة المنشورة بعدين؛ سلامة النص الملصوق ما بتثبت أهليته للنتائج المنسّقة."],
    href:"/docs/ecommerce-markup/",
  },
  html:{
    title:["Review the change before applying it","راجع الفرق قبل التطبيق"],
    body:["Paste a complete HTML document. Supply only the title or description you intend to replace and review the diff. Apply the result to your source or template, then confirm the published page serves the intended title and description.","الصق مستند HTML كامل. اكتب بس العنوان أو الوصف اللي بدك تستبدله وراجع الفرق. طبّق التعديل بالمصدر أو القالب، ثم تأكد إن الصفحة المنشورة بتعرض العنوان والوصف المطلوبين."],
    href:"/docs/html-and-chrome/",
  },
  logs:{
    title:["Investigate repeated paths first","ابدأ بالمسارات اللي بتتكرر"],
    body:["Start with a short period from an Apache or Nginx access log. Review paths with repeated redirects or errors, then check the affected pages. The log's user-agent string is a label supplied by the requester; it does not prove the crawler's identity.","ابدأ بفترة قصيرة من سجل Apache أو Nginx. راجع المسارات اللي فيها تحويلات أو أخطاء متكررة، بعدين افحص الصفحات المتأثرة. اسم الزاحف في user-agent مُرسل مع الطلب، وما بيثبت هويته."],
    href:"/docs/technical-review-tools/",
  },
} satisfies Record<string,{title:Text;body:Text;href:string}>;

export function ToolInputGuide({tool}:{tool:keyof typeof guides}) {
  const {language}=useUiLanguage();
  const [title,body]=[guides[tool].title,guides[tool].body].map(text=>text[language==="ar"?1:0]);
  return <section className="panel" style={{marginBlock:"1rem",padding:"1rem",maxInlineSize:"68ch"}}>
    <h2 style={{fontSize:"1rem",fontWeight:700}}>{title}</h2>
    <p style={{marginBlock:"0.5rem",lineHeight:1.65}}>{body}</p>
    <Link className="text-link" href={guides[tool].href}>{language==="ar"?"افتح الدليل":"Open the guide"}</Link>
  </section>;
}
