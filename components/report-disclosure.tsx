"use client";

import { useId, useState, type ReactNode } from "react";

export function ReportDisclosure({ title, caption, children }: { title: ReactNode; caption?: ReactNode; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return <section className="panel report-disclosure">
    <h2><button type="button" className="report-disclosure-trigger" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span><strong>{title}</strong>{caption && <small>{caption}</small>}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button></h2>
    <div id={id} data-open={open} inert={!open} className="report-disclosure-collapse">
      <div className="report-disclosure-clip">
        <div className="report-disclosure-body">{children}</div>
      </div>
    </div>
  </section>;
}
