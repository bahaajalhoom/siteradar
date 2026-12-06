type Topic = {label:string;cluster:string;state:"covered"|"partial"|"not-covered";evidence:string|null};
export function evaluateTopicCoverage(raw:string){
  const normalize=(value:string)=>value.normalize("NFKC").trim().toLowerCase().replace(/\p{Mark}/gu,"").replace(/[أإآ]/g,"ا").replace(/\s+/g," ");
  const groups=new Map<string,{name:string;topics:Topic[]}>(),seen=new Set<string>();
  let skipped=0,duplicates=0,truncated=false,processed=0;
  for(const line of raw.split(/\r?\n/)){
    if(!line.trim())continue;
    if(processed++>=500){truncated=true;break;}
    const parts=line.split("|").map(x=>x.trim());
    if(parts.length<3||parts.length>4){skipped++;continue;}
    const [cluster,label,state,input]=parts, id=normalize(cluster), key=normalize(label);
    if(!id||!key||cluster.length>120||label.length>180||!["covered","partial","not-covered"].includes(state)){skipped++;continue;}
    const unique=JSON.stringify([id,key]);
    if(seen.has(unique)){duplicates++;continue;}
    let evidence:string|null=null;
    if(input){
      try {
        const u=new URL(input);
        if(input.length>2048||!["http:","https:"].includes(u.protocol)||u.username||u.password)throw new Error();
        evidence=u.href;
      }catch{skipped++;continue;}
    }
    // "Covered" requires a cited source page; a user's unsupported label is partial.
    const verifiedState = state==="covered"&&!evidence?"partial":state as Topic["state"];
    seen.add(unique);
    const group=groups.get(id)??{name:cluster,topics:[]};
    group.topics.push({cluster,label,state:verifiedState,evidence});groups.set(id,group);
  }
  return {skipped,duplicates,truncated,groups:[...groups.values()].map(g=>({
    ...g,covered:g.topics.filter(t=>t.state==="covered").length,partial:g.topics.filter(t=>t.state==="partial").length,
    missing:g.topics.filter(t=>t.state==="not-covered").length,
  }))};
}
