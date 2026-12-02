// Download page: mark this computer's platform, and which installers are out.
const guess = () => {
  const ua = navigator.userAgent;
  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? "";
  if (/Mac/i.test(platform) || /Macintosh/.test(ua)) return "mac-arm";
  if (/Win/i.test(platform)) return /ARM|aarch64/i.test(ua) ? "windows-arm" : "windows";
  if (/Linux/i.test(platform)) return "linux-deb";
  return null;
};
const suggested = guess();
document.querySelector(`[data-platform="${suggested}"]`)?.classList.add("suggested");

const soon = new URLSearchParams(location.search).get("soon");
const status = document.getElementById("soon");
if (soon) {
  status.textContent = "That installer isn't out yet. The first release is on its way.";
  status.classList.remove("hidden");
  status.classList.add("warn");
}

try {
  const summary = await (await fetch("/api/downloads")).json();
  if (summary.version) {
    document.getElementById("version").textContent = `Latest version: ${summary.version}`;
  }
  for (const [platform, ok] of Object.entries(summary.available ?? {})) {
    const card = document.querySelector(`[data-platform="${platform}"]`);
    if (!card || ok) continue;
    const link = card.querySelector("a");
    link.classList.add("off");
    link.removeAttribute("href");
    link.setAttribute("aria-disabled", "true");
    link.textContent = "Coming soon";
  }
} catch {
  // Links still work; they say when an installer isn't out.
}
