export function track(kind: "view" | "add" | "checkout", product = "") {
  try {
    if (
      localStorage.getItem("jb-counts") !== "yes" ||
      navigator.doNotTrack === "1" ||
      location.pathname.startsWith("/admin")
    )
      return;
    void fetch("/api/events", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "strict-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, product, consent: true }),
    }).catch(() => {});
  } catch {
    /* Shopping works when browser storage is disabled. */
  }
}
