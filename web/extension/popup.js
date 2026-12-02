// The toolbar button's menu: start meeting notes on this tab, dictate, or open
// the app. Clicking the button is what lets the extension capture this tab.
const status = document.getElementById("status");
const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];

const run = async (type) => {
  const tab = await activeTab();
  const answer = await chrome.runtime.sendMessage({ type, tabId: tab?.id });
  if (answer?.error) status.textContent = `Couldn't start: ${answer.error}`;
  else window.close();
};

document.getElementById("meeting").addEventListener("click", () => void run("meeting"));
document.getElementById("dictate").addEventListener("click", () => void run("dictate"));
document.getElementById("open").addEventListener("click", () => {
  void chrome.runtime.sendMessage({ type: "open" });
  window.close();
});
