import {collect, matches, parseQuery} from "./gleif.mjs";

const $ = id => document.getElementById(id);
const pageSize = 20;
let records = [], page = 0, active, watch, storageKey;
let checking = false;

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}
function valid(draft) {
  return draft && typeof draft.query === "string" && draft.query.trim().length > 0 &&
    draft.query.length <= 100 && ["once", "continuous"].includes(draft.mode);
}
function clearWatch() {
  watch = null;
  try { localStorage.removeItem(storageKey); } catch { /* storage may be unavailable */ }
  $("stop").hidden = true;
}
function draw() {
  const rows = $("rows");
  rows.replaceChildren();
  for (const record of records.slice(page * pageSize, (page + 1) * pageSize)) {
    const row = rows.insertRow();
    const link = document.createElement("a");
    link.href = "https://search.gleif.org/#/record/" + encodeURIComponent(record.lei);
    link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = record.name;
    row.insertCell().append(link);
    row.insertCell().textContent = [record.city, record.province].filter(Boolean).join(", ");
    row.insertCell().textContent = record.registration || "Unavailable";
  }
  $("results").hidden = !records.length;
  $("page").textContent = "Page " + (page + 1) + " of " + Math.ceil(records.length / pageSize);
  $("prev").disabled = page === 0;
  $("next").disabled = (page + 1) * pageSize >= records.length;
}

async function snapshot(terms, limit, signal) {
  const response = await fetch("/workspace/companies.json", {signal, cache:"no-store"});
  if (response.status === 401 || response.status === 403) {
    location.replace("/sign-in/"); throw new Error("Sign in again.");
  }
  if (!response.ok) throw new Error("The saved directory could not be loaded.");
  const data = await response.json();
  if (data.version !== 1 || !Array.isArray(data.records)) throw new Error("Invalid directory.");
  return {rows:data.records.filter(row => matches(row,terms)).slice(0,limit),
    label:"Directory collected " + new Date(data.collectedAt).toLocaleString("en-ZA")};
}

async function run(draft, refresh = false) {
  let options;
  try { options = parseQuery(draft.query); } catch (e) { $("status").textContent = e.message; return; }
  active?.abort();
  const controller = new AbortController();
  active = controller;
  if (!refresh) {
    clearWatch();
    records = []; page = 0; draw();
  }
  if (draft.mode === "continuous") {
    watch = draft;
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* active for this tab */ }
    $("stop").hidden = false;
  }
  $("status").textContent = "Searching South African businesses…";
  try {
    let rows, label;
    if (draft.mode === "once") {
      try {
        rows = await collect({...options, signal: controller.signal});
        label = "Live GLEIF search";
      } catch (e) {
        if (controller.signal.aborted) return;
        const cached = await snapshot(options.terms, options.limit, controller.signal);
        rows = cached.rows; label = "Live source unavailable. " + cached.label;
      }
    } else {
      const cached = await snapshot(options.terms, options.limit, controller.signal);
      rows = cached.rows; label = cached.label;
    }
    if (active !== controller) return;
    records = rows; page = refresh ? Math.min(page, Math.max(0,Math.ceil(rows.length/pageSize)-1)) : 0; draw();
    $("status").textContent = label + " · " + rows.length + " distinct businesses returned (requested " + options.limit + ").";
  } catch {
    if (active === controller && !controller.signal.aborted) $("status").textContent = "Search unavailable. Please try again.";
  } finally { if (active === controller) active = null; }
}

$("search").addEventListener("submit", e => {
  e.preventDefault();
  if (storageKey) run({query:$("query").value.trim(), mode:new FormData(e.currentTarget).get("mode")});
});
$("stop").onclick = () => {
  active?.abort(); active = null; clearWatch();
  document.querySelector("input[value=once]").checked = true;
  $("status").textContent = "Continuous search stopped.";
};
$("prev").onclick = () => { page--; draw(); };
$("next").onclick = () => { page++; draw(); };
$("download").onclick = () => {
  const escape = value => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  };
  const lines = [["Business","City","Province","Registration number","LEI","Source URL"],
    ...records.map(r=>[r.name,r.city,r.province,r.registration,r.lei,"https://search.gleif.org/#/record/"+r.lei])];
  const url = URL.createObjectURL(new Blob(["\uFEFF"+lines.map(row=>row.map(escape).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a"); a.href=url; a.download="skunky-sa-businesses.csv"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};

async function refresh() {
  if (watch && !active && !checking && !document.hidden) {
    checking = true;
    try { await run(watch,true); } finally { checking = false; }
  }
}
try {
  const response = await fetch("/.auth/me", {cache:"no-store"});
  const principal = (await response.json()).clientPrincipal;
  if (!principal?.userId) location.replace("/sign-in/");
  else {
    storageKey = "skunky-directory-watch:" + principal.userId;
    $("submit").disabled = false;
    const pending = read(sessionStorage,"skunky-pending-search");
    const draft = valid(pending) ? pending : read(localStorage,storageKey);
    sessionStorage.removeItem("skunky-pending-search");
    if (valid(draft)) {
      $("query").value = draft.query;
      document.querySelector('input[value="' + draft.mode + '"]').checked = true;
      await run(draft);
    }
    setInterval(refresh, 15 * 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
  }
} catch { $("status").textContent = "Could not verify your session. Reload to try again."; }
