// Thanks page: copy the license key.
const button = document.getElementById("copy");
const key = document.getElementById("key");
button?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(key.value.trim());
  } catch {
    key.select();
    document.execCommand("copy");
  }
  button.textContent = "Copied";
  setTimeout(() => (button.textContent = "Copy key"), 2000);
});
