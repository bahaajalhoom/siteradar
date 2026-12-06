// This function is copied into the active tab by Chrome; keep it self-contained.
export function captureSignals() {
  const shorten = value => (typeof value === "string" ? value.trim().slice(0, 300) : "");
  const meta = name => shorten(Array.from(document.querySelectorAll("meta[name]")).find(el => el.name.toLowerCase()===name)?.content);
  const canonical = Array.from(document.querySelectorAll("link[rel]")).filter(el=>el.rel.toLowerCase().split(/\s+/).includes("canonical"));
  const headings = Array.from(document.querySelectorAll("h1"));
  return { title:shorten(document.title), description:meta("description"), robots:meta("robots"), language:shorten(document.documentElement.lang),
    canonicalCount:canonical.length, canonical:shorten(canonical[0]?.getAttribute("href")), headings:headings.length, heading:shorten(headings[0]?.textContent) };
}

export function viewSignals(row) {
  return [
    ["Title", row.title || "Missing in rendered tab"], ["Meta description", row.description || "Missing in rendered tab"],
    ["H1 headings", row.heading ? `${row.headings} · ${row.heading}` : String(row.headings)],
    ["Canonical elements", row.canonical ? `${row.canonicalCount} · ${row.canonical}` : String(row.canonicalCount)],
    ["Meta robots", row.robots || "None shown (HTTP headers were not checked)"], ["HTML language", row.language || "Not set"],
  ];
}
