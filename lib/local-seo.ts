export type BusinessDetails = {name:string;address:string;phone:string};
const ordinary=(v:string)=>v.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
function phoneKey(v:string){
  const cleaned=v.normalize("NFKC").trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
  if(!/^\+?[\d .()\-]{5,34}$/.test(cleaned))return "";
  const out=cleaned.replace(/[^\d+]/g,"");
  return out.length>=5?out:"";
}
export function compareBusinessListings(reference:BusinessDetails,raw:string){
  const ref={name:ordinary(reference.name),address:ordinary(reference.address),phone:phoneKey(reference.phone)};
  if(!ref.name||!ref.address||!ref.phone)return null;
  let skipped=0,truncated=false,seen=0;
  const entries=[];
  for(const line of raw.split(/\r?\n/)){
    if(!line.trim())continue;
    if(seen++>=100){truncated=true;break;}
    const parts=line.split("|").map(x=>x.trim());
    if(parts.length!==4||!parts[0]||parts.some(p=>p.length>280)){skipped++;continue;}
    const [listing,name,address,phone]=parts;
    const fields=[["name",ordinary(name)],["address",ordinary(address)],["phone",phoneKey(phone)]] as const;
    entries.push({listing,fields:fields.map(([field,value])=>({field,result:!value?"unverified" as const:value===ref[field]?"match" as const:"different" as const}))});
  }
  return {entries,skipped,truncated};
}
