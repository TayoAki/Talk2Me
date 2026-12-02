// Marshmemos for Chrome and Edge: the service worker.
//
// Meeting notes: the toolbar button captures the tab you're on (a Meet, Zoom
// or Teams call) with chrome.tabCapture, so there's no share dialog and no bot,
// and opens Marshmemos in a small window that records it with your microphone.
//
// Dictation: Alt+Shift+D in any text box records your voice in an offscreen
// document, transcribes it on this computer, and types it where you were.
//
// Everything stays on this computer; only a transcript goes to the AI service
// chosen in Settings, to write notes.

/** Tests only: where the app and the recorder load the speech model from. */
let testModels = null;
self.useTestModels = (path) => {
  testModels = path;
};

const withModels = (params) => {
  if (testModels) params.set("models", testModels);
  return params;
};

const appUrl = (params = new URLSearchParams()) =>
  chrome.runtime.getURL(`index.html?${withModels(params)}`);

/** Opens Marshmemos in a small window beside the page it was started from. */
const openApp = (url = appUrl()) =>
  chrome.windows.create({ url, type: "popup", width: 440, height: 820 });

const loaded = (tabId) =>
  new Promise((resolve) => {
    const check = (id, change) => {
      if (id !== tabId || change.status !== "complete") return;
      chrome.tabs.onUpdated.removeListener(check);
      resolve();
    };
    chrome.tabs.onUpdated.addListener(check);
  });

/** Meeting notes from a tab: its sound, captured directly, plus the microphone. */
async function startMeeting(tabId) {
  // A tab capture is handed to one page, so Marshmemos opens first, and once
  // it has loaded the capture is made for it and sent to it.
  const window = await openApp();
  const appTab = window.tabs[0].id;
  await loaded(appTab);
  const streamId = await chrome.tabCapture.getMediaStreamId({
    targetTabId: tabId,
    consumerTabId: appTab,
  });
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      await chrome.tabs.sendMessage(appTab, { type: "start-meeting", tabStream: streamId });
      return;
    } catch {
      // The page is still starting up.
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error("Marshmemos didn't open");
}

async function ensureRecorder() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (contexts.length > 0) return;
  await chrome.offscreen.createDocument({
    url: `offscreen.html?${withModels(new URLSearchParams())}`,
    reasons: ["USER_MEDIA"],
    justification: "Records your voice for dictation; it's transcribed on this computer.",
  });
}

/** The tab being dictated into, while dictation is on or being written out. */
let dictationTab = null;

const tellPage = (tabId, message) => chrome.tabs.sendMessage(tabId, message).catch(() => {});

/** Starts or stops dictation into the text box in focus in a tab. */
async function toggleDictation(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  await ensureRecorder();
  const answer = await chrome.runtime.sendMessage({ target: "offscreen", type: "toggle" });
  if (answer?.state === "no-microphone") {
    // The recorder can't ask for the microphone itself; a page of ours can.
    await tellPage(tabId, {
      type: "status",
      state: "error",
      message: "Allow the microphone for Marshmemos, then try again.",
    });
    await chrome.tabs.create({ url: chrome.runtime.getURL("allow-microphone.html") });
    return;
  }
  dictationTab = tabId;
  await tellPage(tabId, { type: "status", state: answer?.state });
}
self.startMeeting = startMeeting;
self.toggleDictation = toggleDictation;

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "dictate" && tab?.id !== undefined) void toggleDictation(tab.id);
});

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.type === "meeting") {
    startMeeting(message.tabId).then(
      () => reply({ ok: true }),
      (e) => reply({ error: e.message }),
    );
    return true;
  }
  if (message.type === "dictate") {
    toggleDictation(message.tabId).then(
      () => reply({ ok: true }),
      (e) => reply({ error: e.message }),
    );
    return true;
  }
  if (message.type === "open") {
    void openApp();
    return;
  }
  if (message.type === "dictated" && dictationTab !== null) {
    void tellPage(dictationTab, { type: "insert", text: message.text });
    dictationTab = null;
  }
  if (message.type === "dictation-failed" && dictationTab !== null) {
    void tellPage(dictationTab, {
      type: "status",
      state: "error",
      message: `Couldn't transcribe it: ${message.error}`,
    });
    dictationTab = null;
  }
});
