// The dictation recorder can't ask for the microphone itself, so this page
// asks once for the whole extension.
document.getElementById("allow").addEventListener("click", async () => {
  const status = document.getElementById("status");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    status.textContent = "Done. Press Alt+Shift+D in any text box to dictate.";
  } catch (e) {
    status.textContent = `The microphone wasn't allowed (${e.message}).`;
  }
});
