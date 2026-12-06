import { captureSignals, viewSignals } from "./signals.js";

const button = document.querySelector("#inspect");
const status = document.querySelector("#status");
const output = document.querySelector("#results");

button.addEventListener("click", async () => {
  status.textContent = "";
  output.replaceChildren();
  output.hidden = true;
  button.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active:true, currentWindow:true });
    if (!tab?.id || !/^https?:\/\//.test(tab.url ?? "")) {
      status.textContent = "Open a website tab first. Browser settings and internal pages are not supported.";
      return;
    }
    const [response] = await chrome.scripting.executeScript({ target:{ tabId:tab.id }, func:captureSignals });
    if (!response?.result) throw new Error("No page details");
    for (const [label, value] of viewSignals(response.result)) {
      const name=document.createElement("dt"), field=document.createElement("dd");
      name.textContent=label; field.textContent=value;
      output.append(name,field);
    }
    output.hidden=false;
    status.textContent = "Checked this tab. Nothing was uploaded.";
  } catch {
    status.textContent = "The browser didn’t allow reading this tab. Try a regular web page.";
  } finally { button.disabled=false; }
});
