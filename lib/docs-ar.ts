import type { Guide } from "./docs";
import data from "./docs-ar-data.json";

type Translation = { title:string; description:string; source:string; sections:Record<string,{title:string;body:string;label?:string}> };
export const arabicDocs: Record<string,Translation> = data;

export const arabicGroupDescriptions: Record<string,string> = {
  start:"جهّز أول فحص وتعرّف على مساحة العمل.",
  reports:"افهم الدرجة وتحقّق من المشاكل وحوّل الأدلة إلى خطوات إصلاح.",
  search:"راجع نتائج البحث المحفوظة وأدلة الروابط وخصائص Google المتصلة.",
  tools:"راجع المدخلات الفعلية واختبرها قبل نشر التغيير.",
  integrations:"اربط مساعد برمجة أو شارك تقريرًا أو راجع صلاحيات الحساب.",
};

export function arabicGuide(guide:Guide):Guide {
  const ar=arabicDocs[guide.slug];
  if(!ar) return guide;
  return {...guide,title:ar.title,description:ar.description,sections:guide.sections.map(section=>{
    const entry=ar.sections[section.title];
    if(!entry) return section;
    const releaseDate=section.title.match(/^\d{4}-\d{2}-\d{2} · /)?.[0]??"";
    return {...section,title:releaseDate+entry.title,body:entry.body,
      link:section.link&&entry.label?{...section.link,label:entry.label}:section.link};
  })};
}
