// License emails through Resend, when RESEND_API_KEY is set. Without it the
// key is shown on the thanks page and Stripe's receipt is the record.

export function resendEmail({ apiKey, from, fetchImpl = fetch }) {
  const send = async ({ to, subject, text }) => {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  };
  const steps = (manageUrl) =>
    [
      "To activate it: open Marshmemos, go to Settings > License, paste the key and choose Activate.",
      "It works on one computer at a time. To move it, remove it in the app, or release it here:",
      manageUrl,
    ].join("\n");
  return {
    sendKey: ({ to, key, manageUrl }) =>
      send({
        to,
        subject: "Your Marshmemos license key",
        text: `Thanks for buying Marshmemos.\n\nYour license key:\n\n${key}\n\n${steps(manageUrl)}\n`,
      }),
    sendKeys: ({ to, keys, manageUrl }) =>
      send({
        to,
        subject: "Your Marshmemos license key",
        text: `Here ${keys.length === 1 ? "is your license key" : "are your license keys"}:\n\n${keys.join("\n\n")}\n\n${steps(manageUrl)}\n`,
      }),
  };
}
