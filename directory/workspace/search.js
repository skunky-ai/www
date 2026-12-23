const $ = id => document.getElementById(id);
const api = "/api/directory/searches";
const pageSize = 20;
let current = null;
let offset = 0;
let retry = null;
let busy = false;

async function request(path = "", method = "GET", payload) {
  const response = await fetch(api + path, {
    method, cache: "no-store",
    ...(payload === undefined ? {} : {headers: {"Content-Type": "application/json"}, body: JSON.stringify(payload)}),
  });
  if (response.status === 403) throw new Error("This Microsoft account needs Skunky operator access.");
  if (response.status === 401) throw new Error("Your session has expired. Sign in again to search.");
  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    throw new Error("The search service is unavailable. Please try again.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The search could not be loaded.");
  return result;
}

function draw(search, start) {
  current = search;
  offset = start;
  const body = $("rows");
  body.replaceChildren();
  for (const result of search.rows) {
    const row = body.insertRow();
    for (const value of [result.name, result.email, result.mobile, result.address]) {
      row.insertCell().textContent = value;
    }
  }
  $("results").hidden = search.count === 0;
  $("stop").hidden = search.mode !== "continuous" || !search.enabled;
  $("prev").disabled = offset === 0;
  $("next").disabled = offset + pageSize >= search.count;
  $("page").textContent = `Page ${Math.floor(offset / pageSize) + 1} of ${Math.ceil(search.count / pageSize)}`;
  if (search.status === "queued") {
    $("status").textContent = search.mode === "continuous" && !search.enabled
      ? "Continuous collection stopped."
      : "Search saved in Dataverse. Results will appear after the collector completes.";
  } else {
    const paused = search.mode === "continuous" && !search.enabled ? " · Collection stopped" : "";
    $("status").textContent = `${search.count.toLocaleString()} of ${search.limit.toLocaleString()} requested results saved in Dataverse · Source release ${search.release}${paused}`;
  }
}

function remember(search) {
  const history = $("history");
  let item = Array.from(history.options).find(option => option.value === search.id);
  if (!item) {
    item = document.createElement("option");
    item.value = search.id;
    history.append(item);
  }
  item.textContent = `${search.query} · ${search.mode === "continuous" ? "Continuous" : "One-time"}`;
}

async function load(id, start = 0) {
  let search = await request(`/${encodeURIComponent(id)}?after=${start}`);
  if (start && current?.release !== search.release) {
    start = 0;
    search = await request(`/${encodeURIComponent(id)}`);
  }
  remember(search);
  $("history").value = search.id;
  draw(search, start);
}

async function act(action) {
  if (busy) return;
  busy = true;
  $("submit").disabled = true;
  $("history").disabled = true;
  try { await action(); }
  catch (error) { $("status").textContent = error.message; }
  finally {
    busy = false;
    $("submit").disabled = false;
    $("history").disabled = false;
  }
}

async function submit(query, mode) {
  if (retry?.query !== query || retry?.mode !== mode) retry = {id: crypto.randomUUID(), query, mode};
  $("status").textContent = "Saving the search in Dataverse…";
  const search = await request("", "POST", retry);
  retry = null;
  await load(search.id);
}

async function migrateWatch(searches) {
  const response = await fetch("/.auth/me", {cache: "no-store"});
  if (!response.ok) return;
  const principal = (await response.json()).clientPrincipal;
  if (!principal?.userId) return;
  const key = `skunky-directory-watch:${principal.userId}`;
  let draft;
  try { draft = JSON.parse(localStorage.getItem(key)); }
  catch { return; }
  if (draft?.mode !== "continuous" || typeof draft.query !== "string" || !draft.query.trim()) return;

  const query = draft.query.trim();
  if (!searches.some(search => search.mode === "continuous" && search.query === query)) {
    await submit(query, "continuous");
  }
  try { localStorage.removeItem(key); } catch { /* Dataverse already has this search. */ }
}

$("search").addEventListener("submit", event => {
  event.preventDefault();
  const query = $("query").value.trim();
  const mode = new FormData(event.currentTarget).get("mode");
  act(() => submit(query, mode));
});
$("history").onchange = () => {
  if ($("history").value) act(() => load($("history").value));
};
$("prev").onclick = () => act(() => load(current.id, Math.max(0, offset - pageSize)));
$("next").onclick = () => act(() => load(current.id, offset + pageSize));
$("stop").onclick = () => act(async () => {
  await request(`/${encodeURIComponent(current.id)}`, "PATCH", {enabled: false});
  await load(current.id, offset);
});

function csvCell(value) {
  let content = String(value ?? "");
  if (/^\s*[=+@-]|^[\t\r\n]/.test(content)) content = "'" + content;
  return '"' + content.replaceAll('"', '""') + '"';
}

$("download").onclick = () => act(async () => {
  const {id, release, count, source, attribution} = current;
  const columns = ["Business name", "Email", "Mobile number", "Address", "Overture place ID", "Source release", "Source", "Attribution and licences"];
  const lines = [columns.map(csvCell).join(",")];
  let after = 0;
  while (after < count) {
    $("status").textContent = `Preparing CSV · ${after.toLocaleString()} of ${count.toLocaleString()} records`;
    const page = await request(`/${encodeURIComponent(id)}?after=${after}&limit=1000&release=${encodeURIComponent(release)}`);
    if (!page.rows.length) throw new Error("The CSV could not be completed. Please retry.");
    for (const row of page.rows) {
      lines.push([row.name, row.email, row.mobile, row.address, row.sourceId, release, source, attribution].map(csvCell).join(","));
    }
    after = page.rows.at(-1).rank;
  }
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], {type: "text/csv;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `skunky-businesses-${id.slice(0, 8)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("status").textContent = `CSV downloaded with ${count.toLocaleString()} saved records.`;
});

try {
  const {searches} = await request();
  for (const search of searches) remember(search);
  $("submit").disabled = false;
  $("history").disabled = false;
  let pending;
  try {
    pending = JSON.parse(sessionStorage.getItem("skunky-pending-search"));
    sessionStorage.removeItem("skunky-pending-search");
  } catch { /* Search can continue without browser storage. */ }
  if (typeof pending?.query === "string" && ["once", "continuous"].includes(pending.mode)) {
    $("query").value = pending.query;
    document.querySelector(`input[value="${pending.mode}"]`).checked = true;
    await act(() => submit(pending.query, pending.mode));
  } else {
    await act(async () => {
      await migrateWatch(searches);
      if (!current && searches.length) await load(searches[0].id);
    });
  }
  setInterval(() => {
    if (current && !document.hidden && (current.status === "queued" || current.mode === "continuous" && current.enabled)) {
      act(() => load(current.id, offset));
    }
  }, 60_000);
} catch (error) {
  $("status").textContent = error.message;
}
