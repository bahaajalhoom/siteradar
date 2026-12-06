type Evidence = {label:string; urls:string[]};
const normalize=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/\p{M}/gu,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/[^\p{L}\p{N}]+/gu," ").trim();
function read(raw:string){
  const items=new Map<string,Evidence>();
  let lines=0, mismatches=0, truncated=false;
  for(const line of raw.split(/\r?\n/)){
    if(!line.trim())continue;
    if(lines++>=500){truncated=true;break;}
    const [part,...rest]=line.split("|"), label=part.trim().slice(0,180), key=normalize(label);
    if(!key)continue;
    const evidence=items.get(key)??{label,urls:[]};
    const rawUrl=rest.join("|").trim();
    if(rawUrl){
      try{
        const url=new URL(rawUrl);
        if(!["http:","https:"].includes(url.protocol)||url.username||url.password||rawUrl.length>2000)throw new Error();
        url.hash="";
        if(!evidence.urls.includes(url.href)&&evidence.urls.length<8)evidence.urls.push(url.href);
      }catch{mismatches++;}
    }
    items.set(key,evidence);
  }
  return {items, mismatches, truncated};
}
export function compareTopicInventories(site:string,competitors:readonly {name:string; inventory:string}[]){
  const own=read(site);
  const map=new Map<string,{label:string;competitors:{name:string; urls:string[]}[]}>();
  let invalidLinks=own.mismatches, truncated=own.truncated;
  competitors.slice(0,3).forEach(({name,inventory},index)=>{
    const rows=read(inventory);
    invalidLinks+=rows.mismatches;
    truncated ||= rows.truncated;
    for(const [key,item] of rows.items){
      if(own.items.has(key))continue;
      const gap=map.get(key)??{label:item.label,competitors:[]};
      gap.competitors.push({name:name.trim().slice(0,100)||`Competitor ${index+1}`,urls:item.urls});
      map.set(key,gap);
    }
  });
  return {ownTopics:own.items.size,invalidLinks,truncated,gaps:[...map.values()]
    .sort((a,b)=>b.competitors.length-a.competitors.length||a.label.localeCompare(b.label))};
}
