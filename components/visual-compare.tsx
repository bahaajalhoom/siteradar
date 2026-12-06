"use client";
import {useRef,useState,type FormEvent} from "react";
import {comparePixels,maxPixels} from "@/lib/visual-compare";
const limit=8*1024*1024;
async function readLocal(file:File) {
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>limit) throw new Error("Choose PNG, JPEG or WebP screenshots under 8 MiB each.");
  const bitmap=await createImageBitmap(file);
  try {
    const {width,height}=bitmap;
    if(width*height>maxPixels)throw new Error("Use screenshots under 4 million pixels each.");
    const canvas=document.createElement("canvas");
    canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error("Image comparison is unavailable in this browser.");
    ctx.drawImage(bitmap,0,0);
    return {width,height,pixels:ctx.getImageData(0,0,width,height).data};
  } finally {bitmap.close();}
}
export function VisualCompare(){
  const before=useRef<HTMLInputElement>(null),after=useRef<HTMLInputElement>(null),out=useRef<HTMLCanvasElement>(null);
  const [threshold,setThreshold]=useState(12);
  const [report,setReport]=useState<null|{changed:number;total:number;bounds:{left:number;right:number;top:number;bottom:number}|null}>(null);
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  async function inspect(e:FormEvent){
    e.preventDefault();setError("");setReport(null);
    const a=before.current?.files?.[0],b=after.current?.files?.[0];
    if(!a||!b){setError("Select both screenshots.");return;}
    setPending(true);
    try {
      const [left,right]=await Promise.all([readLocal(a),readLocal(b)]);
      if(left.width!==right.width||left.height!==right.height)throw new Error("Screenshots must have the same pixel dimensions. Use the same viewport and zoom.");
      const {diff,...report}=comparePixels(left.pixels,right.pixels,left.width,left.height,threshold);
      const canvas=out.current;
      if(!canvas)throw new Error("The result canvas is unavailable.");
      canvas.width=left.width;canvas.height=left.height;
      const ctx=canvas.getContext("2d");
      if(!ctx)throw new Error("Image comparison is unavailable.");
      const pixels=ctx.createImageData(left.width,left.height);pixels.data.set(diff);ctx.putImageData(pixels,0,0);
      setReport(report);
    } catch(err){setError(err instanceof Error?err.message:"Could not compare images.");}
    finally{setPending(false);}
  }
  return <section className="panel report-panel" style={{minWidth:0,overflowWrap:"anywhere"}}>
    <form onSubmit={inspect} className="report-panel">
      <p>Choose two screenshots taken at the same viewport and zoom. Images are read in this tab only, not uploaded or saved. The diff shows pixels, not what caused the change.</p>
      <div className="filters">
        <label>Before screenshot <input ref={before} type="file" accept="image/png,image/jpeg,image/webp" required disabled={pending}/></label>
        <label>After screenshot <input ref={after} type="file" accept="image/png,image/jpeg,image/webp" required disabled={pending}/></label>
        <label>Ignore color changes up to {threshold} <input type="range" min="0" max="64" value={threshold} disabled={pending} onChange={e=>setThreshold(Number(e.target.value))}/></label>
        <button className="btn" disabled={pending}>Compare screenshots</button>
      </div>
    </form>
    {error&&<p role="alert">{error}</p>}
    {pending&&<p role="status">Comparing screenshots…</p>}
    {report&&<>
      <h2>Observed screenshot changes</h2>
      <p role="status">{report.changed.toLocaleString()} of {report.total.toLocaleString()} pixels changed ({(report.changed/report.total*100).toFixed(2)}%).</p>
      {report.bounds&&<p>Change area: x {report.bounds.left}–{report.bounds.right}, y {report.bounds.top}–{report.bounds.bottom}.</p>}
    </>}
    <canvas aria-label="Screenshot difference, with changed pixels highlighted in magenta" ref={out} hidden={!report} style={{maxWidth:"100%",height:"auto"}}/>
  </section>;
}
