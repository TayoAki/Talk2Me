// Your license page: look up a key, release its computer, or email the key.
const $ = (id) => document.getElementById(id);
const show = (el, text, warn = false) => {
  el.textContent = text;
  el.classList.toggle("warn", warn);
  el.classList.remove("hidden");
};
const post = async (path, body) => {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
};
const date = (value) =>
  value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "";
const PLATFORM = { macos: "Mac", windows: "Windows", linux: "Linux" };
let key = "";

const render = (data) => {
  $("license").classList.remove("hidden");
  $("l-email").textContent = data.email;
  $("l-issued").textContent = date(data.issued);
  const a = data.activation;
  if (data.status === "refunded") {
    $("l-device").textContent = "This purchase was refunded.";
    $("release-box").classList.add("hidden");
    return;
  }
  $("l-device").textContent = a
    ? `${a.device_name || "A computer"}${a.platform ? ` (${PLATFORM[a.platform] ?? a.platform})` : ""}, since ${date(a.activated_at)}`
    : "No computer yet. Activate it in the app.";
  $("release-box").classList.toggle("hidden", !a);
  $("l-moves").textContent =
    data.moves_left > 0
      ? `Releasing frees the license for another computer; that computer stops using it the next time it checks. ${data.moves_left} ${data.moves_left === 1 ? "move" : "moves"} left this month.`
      : "This license has moved as often as it can this month. Write to support to move it again.";
  $("release").disabled = data.moves_left === 0;
};

$("lookup").addEventListener("submit", async (e) => {
  e.preventDefault();
  key = $("key").value.replace(/\s+/g, "");
  $("lookup-status").classList.add("hidden");
  $("release-status").classList.add("hidden");
  const { status, data } = await post("/api/manage", { key });
  if (status !== 200) {
    $("license").classList.add("hidden");
    return show(
      $("lookup-status"),
      "That isn't a Marshmemos license key. Check it was copied whole.",
      true,
    );
  }
  render(data);
});

$("release").addEventListener("click", async () => {
  const { status, data } = await post("/api/release", { key });
  if (status === 429 || data.error === "too_many_moves") {
    return show(
      $("release-status"),
      "This license has moved too often this month. Write to support.",
      true,
    );
  }
  show($("release-status"), "Released. Activate it on your new computer.");
  const refreshed = await post("/api/manage", { key });
  if (refreshed.status === 200) render(refreshed.data);
});

$("recover").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { data } = await post("/api/recover", { email: $("email").value });
  show(
    $("recover-status"),
    data.sent
      ? "If that email bought a license, its key is on the way."
      : "Email isn't set up yet. Write to support with your receipt and we'll send your key.",
    !data.sent,
  );
});
