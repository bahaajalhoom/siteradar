export const MAX_RANK_GRID_INPUT = 240000;
export const MAX_GRID_AXIS = 15;
const MAX_ROWS = 1500;

export type GridRank = {state:"ranked";position:number} | {state:"not_found";depth:number} |
  {state:"unmeasured"} | {state:"conflict"};
export type LocalRankCell = GridRank & {row:number; col:number; latitude?:number; longitude?:number};
export type LocalRankGrid = {
  keyword:string; market:string; source:string; checkedAt:string;
  rows:number; columns:number; cells:LocalRankCell[];
};
export type LocalGridImport = {ok:true; grids:LocalRankGrid[]; conflicts:number} | {ok:false; error:string};
const required = ["keyword","market","source","checked_at","row","col","rank"] as const;
const optional = ["depth","lat","lon"] as const;
const fields = new Set<string>([...required,...optional]);

function splitRow(line:string, separator:string): string[] | null {
  const columns:string[] = [];
  let pos=0;
  while (pos <= line.length) {
    let value="";
    if (line[pos] === '"') {
      pos++;
      let closed=false;
      while (pos < line.length) {
        if (line[pos] === '"') {
          pos++;
          if (line[pos] !== '"') { closed=true; break; }
        }
        value+=line[pos++];
      }
      if (!closed || (pos<line.length && line[pos]!==separator)) return null;
    } else {
      const next=line.indexOf(separator,pos);
      value=line.slice(pos,next===-1?line.length:next);
      if (value.includes('"')) return null;
      pos=next===-1?line.length:next;
    }
    columns.push(value.trim());
    if (pos===line.length) break;
    pos++;
  }
  return columns;
}

const bounded = (value:string, max:number) => /^[1-9]\d{0,3}$/.test(value) && Number(value)<=max ? Number(value) : null;
function instant(value:string) {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) return null;
  const timestamp=Date.parse(value), day=Date.parse(value.slice(0,10));
  if (!Number.isFinite(timestamp) || !Number.isFinite(day) || new Date(day).toISOString().slice(0,10)!==value.slice(0,10)) return null;
  return new Date(timestamp).toISOString();
}
const coord = (value:string,max:number) =>
  /^-?(?:0|[1-9]\d{0,2})(?:\.\d{1,8})?$/.test(value) && Math.abs(Number(value))<=max ? Number(value) : null;
const sameCell = (a:LocalRankCell,b:LocalRankCell) =>
  a.state===b.state && a.latitude===b.latitude && a.longitude===b.longitude &&
  (a.state!=="ranked" || (b.state==="ranked" && a.position===b.position)) &&
  (a.state!=="not_found" || (b.state==="not_found" && a.depth===b.depth));

export function importLocalRankGrid(input:string):LocalGridImport {
  const fail=(error:string):LocalGridImport=>({ok:false,error});
  if (!input.trim() || input.length>MAX_RANK_GRID_INPUT) return fail("Paste a CSV or TSV with a header and observations (maximum 240,000 characters).");
  const lines=input.replace(/^\uFEFF/,"").split(/\r?\n/).map((line,index)=>({line,number:index+1})).filter(item=>item.line.trim());
  if (lines.length<2) return fail("Add at least one observation below the header.");
  if (lines.length>MAX_ROWS+1) return fail("Import up to 1,500 observations at a time.");
  const sep=lines[0].line.includes("\t") ? "\t" : ",";
  const header=splitRow(lines[0].line,sep)?.map(col=>col.toLowerCase());
  if (!header || new Set(header).size!==header.length || required.some(name=>!header.includes(name)) ||
      header.some(name=>!fields.has(name)) || header.includes("lat")!==header.includes("lon"))
    return fail("Expected keyword, market, source, checked_at, row, col, rank; optional depth and paired lat, lon.");
  const groups=new Map<string,{grid:LocalRankGrid;cells:Map<string,LocalRankCell>}>();
  let conflicts=0;
  for (const {line,number} of lines.slice(1)) {
    const values=splitRow(line,sep);
    if (!values || values.length!==header.length) return fail(`Line ${number}: column count or quote format does not match the header.`);
    const get=(name:string)=>values[header.indexOf(name)]??"";
    const keyword=get("keyword"), market=get("market"), source=get("source"), checkedAt=instant(get("checked_at"));
    if ([keyword,market,source].some(value=>!value || value.length>120 || /[\u0000-\u001f\u007f]/.test(value)) || !checkedAt)
      return fail(`Line ${number}: supply keyword, market, source, and ISO date/time with a timezone (e.g. 2026-12-06T12:00:00Z).`);
    const row=bounded(get("row"),MAX_GRID_AXIS), col=bounded(get("col"),MAX_GRID_AXIS);
    if (!row || !col) return fail(`Line ${number}: grid row and column must be whole numbers from 1 to 15.`);
    const rankValue=get("rank").toLowerCase(), depthInput=get("depth"), depth=bounded(depthInput,1000);
    if (depthInput && depth===null) return fail(`Line ${number}: result depth must be a whole number from 1 to 1000.`);
    let rank:GridRank;
    if (!rankValue || rankValue==="unmeasured") rank={state:"unmeasured"};
    else if (rankValue==="not_found" && depth) rank={state:"not_found",depth};
    else {
      const position=bounded(rankValue,1000);
      if (!position || (depth && position>depth)) return fail(`Line ${number}: use a numeric rank within the result depth, not_found with its depth, or leave rank blank if unmeasured.`);
      rank={state:"ranked",position};
    }
    const lat=get("lat"), lon=get("lon");
    const latitude=lat?coord(lat,90):null, longitude=lon?coord(lon,180):null;
    if ((lat || lon) && (latitude===null || longitude===null))
      return fail(`Line ${number}: include valid paired latitude and longitude, or leave both blank.`);
    const cell:LocalRankCell={row,col,...rank,...(latitude!==null && longitude!==null?{latitude,longitude}:{})};
    const groupId=JSON.stringify([keyword,market,source,checkedAt]);
    let group=groups.get(groupId);
    if (!group) {
      group={grid:{keyword,market,source,checkedAt,rows:0,columns:0,cells:[]},cells:new Map()};
      groups.set(groupId,group);
    }
    group.grid.rows=Math.max(group.grid.rows,row);
    group.grid.columns=Math.max(group.grid.columns,col);
    const key=`${row}:${col}`;
    const saved=group.cells.get(key);
    if (saved?.state==="conflict") continue;
    if (saved && !sameCell(saved,cell)) {
      conflicts++;
      group.cells.set(key,{row,col,state:"conflict"});
    } else if (!saved) group.cells.set(key,cell);
  }
  const grids=[...groups.values()].map(({grid,cells})=>({...grid,cells:[...cells.values()]}))
    .sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt)||a.keyword.localeCompare(b.keyword));
  return {ok:true,grids,conflicts};
}

export function localRankGridCoverage(grid:LocalRankGrid) {
  const ranked=grid.cells.filter(cell=>cell.state==="ranked").length;
  const notFound=grid.cells.filter(cell=>cell.state==="not_found").length;
  const conflicts=grid.cells.filter(cell=>cell.state==="conflict").length;
  return {ranked,notFound,conflicts,unmeasured:grid.rows*grid.columns-ranked-notFound-conflicts};
}
