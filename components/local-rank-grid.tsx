"use client";

import { useState } from 'react';
import {
  importLocalRankGrid, localRankGridCoverage, MAX_RANK_GRID_INPUT, type LocalGridImport,
} from '@/lib/local-rank-grid';
import styles from './local-rank-grid.module.css';

export function LocalRankGridView() {
  const [raw,setRaw]=useState('');
  const [result,setResult]=useState<LocalGridImport|null>(null);
  const [selected,setSelected]=useState(0);
  const grid=result?.ok ? result.grids[selected] : null;
  const coverage=grid && localRankGridCoverage(grid);
  const cells=new Map(grid?.cells.map(cell=>[`${cell.row}:${cell.col}`,cell]));

  return <div className={`report-panel ${styles.wrap}`}>
    <section className="panel report-panel">
      <h2>Import your observations</h2>
      <p>Paste each captured map result with the search keyword, market, collection source and time. Use row and column to pin observations in your original grid.</p>
      <details>
        <summary>CSV and TSV format</summary>
        <p>Required columns: <code>keyword,market,source,checked_at,row,col,rank</code>. Optional: <code>depth</code>, and paired <code>lat,lon</code>. Use a timezone-aware ISO timestamp and grid coordinates from 1 to 15.</p>
        <p>Use a numeric rank when found. Use <code>not_found</code> only when you checked, with the number of results examined in <code>depth</code>. Leave <code>rank</code> blank if unmeasured. Include all outer rows and columns, using blank ranks for boundary cells that were not checked.</p>
      </details>
      <form className="report-panel" onSubmit={event=>{event.preventDefault();setResult(importLocalRankGrid(raw));setSelected(0);}}>
        <label>Local rank observations (CSV or TSV)
          <textarea value={raw} onChange={event=>{setRaw(event.target.value);setResult(null);}} spellCheck={false}
            autoComplete="off" rows={8} maxLength={MAX_RANK_GRID_INPUT} required
            placeholder="keyword,market,source,checked_at,row,col,rank,depth,lat,lon" />
        </label>
        <div className={styles.actions}>
          <button className="btn" type="submit">Build observation grid</button>
          <button className="btn" type="button" onClick={()=>{setRaw('');setResult(null);setSelected(0);}}>Clear</button>
        </div>
      </form>
      <p className="muted">Runs in this browser tab. No requests to map providers or automatic ranking checks. Imported coordinates and observations are not saved or uploaded.</p>
      {result && !result.ok && <p role="alert">{result.error}</p>}
    </section>
    {grid && coverage && result?.ok && <section className="panel report-panel">
      <h2>Local rank observations</h2>
      <label>Observation group <select value={selected} onChange={event=>setSelected(Number(event.target.value))}>
        {result.grids.map((item,index)=><option key={index} value={index}>{item.keyword} · {item.market} · {item.source} · {item.checkedAt}</option>)}
      </select></label>
      <p className="muted">Only matching keyword, market, source and measurement time are grouped. Grid coordinates are imported, not geographic estimates.</p>
      <ul className={styles.counts} aria-label="Grid coverage">
        <li>Ranked: <strong>{coverage.ranked}</strong></li><li>Not found: <strong>{coverage.notFound}</strong></li>
        <li>Unmeasured: <strong>{coverage.unmeasured}</strong></li><li>Conflicting: <strong>{coverage.conflicts}</strong></li>
      </ul>
      {!!result.conflicts && <p className="muted" role="status">Conflicting duplicate cells are shown separately, not included as ranked or not found.</p>}
      <div className={styles.table} role="region" aria-label="Local rank grid scroll area" tabIndex={0}>
        <table>
          <caption><bdi>{grid.keyword}</bdi> · <bdi>{grid.market}</bdi> · <bdi>{grid.source}</bdi> · <time dateTime={grid.checkedAt}>{grid.checkedAt}</time></caption>
          <thead><tr><th scope="col">Row</th>{Array.from({length:grid.columns},(_,i)=><th scope="col" key={i}>Col {i+1}</th>)}</tr></thead>
          <tbody>{Array.from({length:grid.rows},(_,y)=><tr key={y}>
            <th scope="row">Row {y+1}</th>
            {Array.from({length:grid.columns},(_,x)=>{
              const cell=cells.get(`${y+1}:${x+1}`);
              const state=cell?.state??"unmeasured";
              return <td key={x} data-state={state}>
                {cell?.state==="ranked" ? <strong>#{cell.position}</strong> : cell?.state==="not_found"
                  ? <>Not found <small>Top {cell.depth} checked</small></>
                  : state==="conflict" ? "Conflicting data" : "Unmeasured"}
                {cell?.latitude!==undefined && cell.longitude!==undefined && <small aria-label="Coordinates" dir="ltr">{cell.latitude}, {cell.longitude}</small>}
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
  </div>;
}
