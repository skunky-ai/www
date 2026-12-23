const params = new URLSearchParams(location.hash.slice(1));
const query = (params.get("query") || "").trim().slice(0, 100);
if (query) {
  const mode = params.get("mode") === "continuous" ? "continuous" : "once";
  const intent = document.getElementById("intent");
  intent.hidden = false;
  intent.textContent = (mode === "continuous" ? "Continuous search" : "One-time search") + " · " + query;
  try { sessionStorage.setItem("skunky-pending-search", JSON.stringify({query, mode})); }
  catch { document.getElementById("message").textContent = "Enter your search again after sign-in."; }
}
try {
  const response = await fetch("/.auth/me", {cache: "no-store"});
  if (response.ok && (await response.json()).clientPrincipal) location.replace("/workspace/");
} catch { /* The sign-in link remains usable. */ }
