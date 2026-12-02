// Marshmemos dictation, in the page: shows that it's listening and types what
// was said into the text box that was in focus. Injected on demand by
// background.js, once per page.
(() => {
  if (window.__marshmemosDictation) return;
  window.__marshmemosDictation = true;

  let target = null;
  let badge = null;
  let hideTimer = null;

  const show = (text, { hideAfter } = {}) => {
    clearTimeout(hideTimer);
    if (!badge) {
      badge = document.createElement("div");
      badge.setAttribute("role", "status");
      badge.style.cssText =
        "position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:360px;" +
        "padding:10px 14px;border-radius:12px;background:#5b5bf5;color:#fff;" +
        "font:500 13px/1.4 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.2)";
      document.documentElement.append(badge);
    }
    badge.textContent = text;
    if (hideAfter) hideTimer = setTimeout(hide, hideAfter);
  };
  const hide = () => {
    badge?.remove();
    badge = null;
  };

  const insert = (text) => {
    const el = target;
    if (!text) {
      show("Nothing was heard.", { hideAfter: 3000 });
      return;
    }
    if (
      el &&
      (el.tagName === "TEXTAREA" ||
        (el.tagName === "INPUT" && /^(text|search|email|url|)$/i.test(el.type)))
    ) {
      el.focus();
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? start;
      const before = el.value.slice(0, start);
      const spaced = before && !/\s$/.test(before) ? ` ${text}` : text;
      el.setRangeText(spaced, start, end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
      hide();
    } else if (el && el.isContentEditable) {
      el.focus();
      document.execCommand("insertText", false, text);
      hide();
    } else {
      void navigator.clipboard?.writeText(text);
      show("Copied, since no text box was selected: paste it where you need it.", {
        hideAfter: 5000,
      });
    }
  };

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "status") {
      if (message.state === "listening") {
        target = document.activeElement;
        show("Listening… press Alt+Shift+D again to type it");
      } else if (message.state === "writing") {
        show("Writing it out…");
      } else if (message.state === "error") {
        show(message.message, { hideAfter: 6000 });
      }
    }
    if (message.type === "insert") insert(message.text);
  });
})();
