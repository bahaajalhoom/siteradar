"use client";
import {useState} from "react";
import {compareBusinessListings} from "@/lib/local-seo";
export function LocalSeo(){
  const [ref,setRef]=useState({name:"",address:"",phone:""});
  const [lists,setLists]=useState("");
  const [result,setResult]=useState<ReturnType<typeof compareBusinessListings>>(null);
  const [message,setMessage]=useState("");
  return <section className="panel report-panel" style={{minWidth:0,overflowWrap:"anywhere"}}>
    <form className="report-panel" onSubmit={e=>{
      e.preventDefault();
      const comparison=compareBusinessListings(ref,lists);
      setResult(comparison);
      setMessage(comparison?"":"Provide your official name, address and a valid phone number.");
    }}>
      <p>Enter the business details you want all listings to use. Nothing is uploaded or stored.</p>
      <div className="filters">
        {(["name","address","phone"] as const).map(field=><label key={field}>Official {field} <input required maxLength={280} value={ref[field]} onChange={e=>{setRef({...ref,[field]:e.target.value});setResult(null);}}/></label>)}
      </div>
      <label style={{display:"grid"}}>Listing rows<textarea required rows={8} value={lists} maxLength={110000} onChange={e=>{setLists(e.target.value);setResult(null);}}/></label>
      <p>One listing per line: <code>label | business name | address | phone</code>. A blank field is unverified. Phone country codes are not inferred.</p>
      <button className="btn">Compare business listings</button>
    </form>
    <p role="status">{message}</p>
    {result&&<><h2>Listing consistency</h2>
      <p>{result.entries.length} listings checked, {result.skipped} invalid rows skipped.{result.truncated&&" Only the first 100 nonempty rows were checked."}</p>
      <div className="table-scroll"><table><thead><tr><th>Listing</th><th>Name</th><th>Address</th><th>Phone</th></tr></thead>
      <tbody>{result.entries.map((entry,i)=><tr key={i}><th scope="row"><bdi>{entry.listing}</bdi></th>
        {entry.fields.map(f=><td key={f.field}>{f.result}</td>)}</tr>)}</tbody></table></div></>}
  </section>;
}
