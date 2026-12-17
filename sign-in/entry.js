(async function () {
  const params = new URLSearchParams(location.hash.slice(1) || location.search);
  const query = (params.get("query") || "").trim().slice(0, 100);
  const mode = params.get("mode") === "continuous" ? "continuous" : "once";
  if (query) {
    const draft = document.getElementById("draft");
    draft.textContent = (mode === "continuous" ? "Continuous collection" : "One-time scan") + " · " + query;
    draft.hidden = false;
  }
  const status = document.getElementById("status");
  try {
    const response = await fetch("./console.json", { cache: "no-store", redirect: "error" });
    if (!response.ok) throw new Error();
    const { origin } = await response.json();
    const target = new URL(origin);
    if (target.protocol !== "https:" || target.origin !== origin) throw new Error();
    target.pathname = "/sign-in";
    if (query) target.hash = new URLSearchParams({ query, mode }).toString();
    const link = document.getElementById("continue");
    link.href = target.href;
    link.hidden = false;
    status.textContent = "Use your Skunky operator account to review and start your collection.";
  } catch {
    status.textContent = "Online collection is currently unavailable. Your search has not started.";
  }
})();
