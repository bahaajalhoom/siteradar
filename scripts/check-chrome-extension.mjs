import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
import {captureSignals,viewSignals} from "../integrations/chrome-extension/signals.js";
const manifest=JSON.parse(await readFile(new URL("../integrations/chrome-extension/manifest.json",import.meta.url),"utf8"));
assert.deepEqual(manifest.permissions,["activeTab","scripting"]);
assert.equal(manifest.host_permissions,undefined);
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  await page.setContent('<html lang="ar"><title>Sample title</title><meta NAME="DESCRIPTION" content="Example description"><meta name="robots" content="noindex"><link rel="canonical" href="/preferred/"><h1>Test heading</h1><h1>Second heading</h1>');
  const signals=await page.evaluate(captureSignals);
  assert.deepEqual(signals,{title:"Sample title",description:"Example description",robots:"noindex",language:"ar",canonicalCount:1,canonical:"/preferred/",headings:2,heading:"Test heading"});
  assert.equal(viewSignals({...signals,robots:""})[4][1],"None shown (HTTP headers were not checked)");
  console.log("Extension evidence extraction verified in Chromium; active-tab permissions only.");
}finally{await browser.close()}
