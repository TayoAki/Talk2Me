# Positioning: the one thing that makes Talk2Me stand out

**Date:** 27 November 2026. **Question:** Talk2Me sells for $10 once. What single thing would make it stand out
from Wispr Flow and the free open-source apps? Should it target older adults, or another group?

**Method:** each group was tested with the niche-validation method in five steps:

1. Find people asking for a tool they intend to buy.
2. Read competitors' live pricing pages.
3. Work out the margin at $10.
4. Name the places where these buyers gather.
5. Rank evidence: money already spent outranks requests, which outrank discussion, which outranks statistics.

The detailed notes, with every source linked:

| Notes | Group tested |
| --- | --- |
| [seniors.md](positioning/seniors.md) | Adults 65+ and the family members who set up their computers |
| [accessibility.md](positioning/accessibility.md) | People who can't type comfortably: RSI, arthritis, tremor and other motor conditions |
| [privacy-and-competitor-gaps.md](positioning/privacy-and-competitor-gaps.md) | Privacy-sensitive professionals, plus 34 dated complaints about Wispr Flow and its paid rivals |
| [dyslexia-and-esl.md](positioning/dyslexia-and-esl.md) | People with dyslexia, and non-native speakers who must write English at work |
| [translation-smoke-test.md](positioning/translation-smoke-test.md) | Whether Talk2Me's offline models can translate well enough to send |

Follow-up: [where Talk2Me can build a moat](reports/Where%20Talk2Me%20can%20build%20a%20moat.md) (28 November 2026).

**Limits that apply to all of it:**

- Reddit blocked this environment, so every count of buying-intent posts is a floor.
- No group cleared the strict bar of 20+ recent buying-intent posts.
- The recommendation below is therefore a bet to test cheaply, not a proven market.

---

## The answer

> **Speak your language. Send perfect English.**
> Talk in Spanish, Hindi, Chinese, Arabic or your own mix, and Talk2Me types natural, correctly formatted English
> into Gmail, Slack or any other app. Offline on Mac, Windows and Linux. $10 once.

The target is people who think in one language but must write English at work: immigrants, international
students, and employees of global companies.

**Why this group:**

1. **They already pay, out of their own pocket, every year.** Grammarly, DeepL, QuillBot and Wordtune cost $60–$180
   a year. Apps that turn speech into English charge subscriptions:
   - Oravo: $9.99 a month or $99.99 a year, and claims 10,000+ users.
   - Typeless Pro: $12–$30 a month.
   - Wispr Flow has a "Translate to English" feature, but it is a beta and it isn't on the front page.

   No one sells this as cheap, offline and one-time.
2. **$10 once is a sharp contrast** with $100+ a year. It matters most where $12 a month is a lot of money. That
   last point is my inference; it was not tested.
3. **Low support load.** These buyers already type and install apps. Margin stays at about 72–76% after card fees,
   support and refunds. The older and accessibility audiences fall below 50% at $10.
4. **It builds on what Talk2Me already has:** offline Local AI, app-aware formatting (email layout in Gmail and
   Outlook, casual tone in chat), the output guards and snippets. "Speak Hindi into Gmail and get a laid-out
   English email" is a demo no free app can match today.
5. **It works offline with the Polished model.** In a 12-message smoke test, Qwen3 4B produced sendable English
   for 9 messages, needed a small fix for 2, and failed 1, a prompt injection that the existing length guard
   would catch. The Fast 1.5B model was not good enough: it reversed "don't cancel the demo" and invented
   dates. See [translation-smoke-test.md](positioning/translation-smoke-test.md).

**What could still kill it:**

- **Free substitutes.** People already paste their drafts into ChatGPT or Copilot. Typeless gives translation away on
  its free tier, so "it translates" alone won't sell. The pitch has to be "in place, in any app, formatted, offline,
  one price".
- **Trust.** Users often can't check the English they send. A wrong date or a lost "don't" in a client email is
  worse than no tool, so a check view is required, not optional.
- **Volume is unproven.** The pain is described often, but explicit "recommend me a tool" posts are rare, about 2
  in the windows searched.

---

## Scorecard

| Group | Money already spent | 20+ buying-intent posts | Rivals with public prices | Margin at $10 | Where they gather | Support load | Talk2Me today | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Non-native speakers writing English at work** | **Direct and repeated: $60–$180 a year; speech-to-English apps $10–$15 a month** | ❌ Pain is common; about 2 explicit requests | ✅ Oravo, Typeless, Wispr, Grammarly, DeepL | ✅ 72–76% | 🟡 r/expats, international-student groups; LinkedIn and YouTube business-English creators not yet researched | Low (assumed) | Feasible with the 4B model; needs a translation mode | **PICK, once the test below passes** |
| General Wispr switchers | Wispr $12–$15 a month | 🟡 34 complaints: privacy 13, price 10, accuracy 5 | ✅ Wispr, Willow, Aqua, Superwhisper, VoiceInk, Spokenly | ✅ about 83% | ✅ HN, r/macapps (about 90 dictation launch posts in 6 months, so crowded) | Low | Built | **Default message** for everyone else |
| RSI, hand pain, tremor | Real, but mostly funded buyers paying for Dragon: $686–$740, TalkType £240–£600 a year | ❌ 2 clear posts plus about 12 related | ✅ crowded: 25+ vendors chase "Dragon alternative"; Voibe sells hands-free for $199 lifetime | 🟡 57% if the buyer can press a key; negative if they need hands-free setup help | ✅ r/RSI, r/carpaltunnel, r/EssentialTremor, Talon Slack | Medium to high | Missing hands-free start and voice correction | RESEARCH SLOT; next feature, later an Access edition |
| Dyslexia | Large, but institutional: UK DSA spent £203m in 2023/24, and plans to stop funding most dictation | ❌ about 9 in 13 months | ✅ Read&Write $184 a year, Speechify $139 a year | ✅ 72–76% | ✅ r/Dyslexia, r/dysgraphia | Medium | Needs read-back and a plain mode | RESEARCH SLOT; secondary message |
| Adults 65+ and their families | Weak: 1 clear recent case among 24 posts; families set up the free built-in tools | ❌ | ✅ but no sales shown: Voibe, LumeVoice, Voicy, Blip, Dragon | ❌ about 27%; 50% needs 6.6 support minutes or less per buyer | ✅ AgingCare, Gransnet, Mumsnet Elderly Parents, Parkinson's UK forum | High | Has toggle mode; no read-back, large interface or remote setup; installers not yet signed | RESEARCH SLOT; not at $10 |
| Privacy professionals (therapists, lawyers, doctors) | Real, but for cloud note tools with a signed BAA at $15–$119 a month | ❌ about 12 posts, none naming a budget | ✅ 15+ "on-device, no BAA needed" vendors | ❌ security questionnaires don't fit a $10 sale | ✅ | High | Default settings contradict a privacy headline (see below) | REJECT at $10 |

---

## What about targeting older adults?

**Not as the launch audience at $10.** The need is real:

- 47% of Americans 65+ have diagnosed arthritis.
- About 70% of households headed by someone 65+ own a computer.

Four things work against it:

1. **Little evidence that they buy.** Of 24 posts from older adults or their families asking for voice typing, 3
   are from the last 12 months. Only one is a clear case of a 65+ person who needs dictation on a computer. In that
   one, the son set up free Windows dictation. The only purchases mentioned were of Dragon, which has stopped
   selling its consumer editions.
2. **Free tools are improving on new computers.** Windows fluid dictation on Copilot+ PCs and macOS 27 punctuation
   on M3 Macs both now do part of what Talk2Me's cleanup does.
3. **Support erases the margin.** At $10, margin drops below 50% once support averages more than 6.6 minutes per
   buyer. A plausible average for this audience is about 10 minutes, which leaves 27%.
4. **Trust.** Talk2Me asks for the macOS Accessibility permission, and the FBI tells older adults not to download
   unfamiliar software. An unsigned $10 installer from an unknown seller looks like the scams they are warned about.

**How to serve them later:** a "voice typing for Mum and Dad, set up for you" edition at about $49. It would
include a 30-minute remote setup and be sold to the adult children. Test it with a two-week landing page; pass at
20 paid orders in 30 days. The hands-free and read-back features below would serve them too.

**Runner-up idea: hands-free, voice-correctable dictation.** You say a phrase to start and stop, and fix mistakes
by voice ("scratch that", "select X", "capitalize that"). It serves people with RSI, arthritis and tremor, and
older users. Dragon for Mac was discontinued in 2018, and nothing combines voice correction, modern accuracy, all
three platforms and a one-time price. It comes second for three reasons:

- About 25 vendors already chase "Dragon alternative" searches.
- Users who depend on it need far more support.
- The money sits with funded buyers.

Build it after the translation mode. Sell it at $10 for people who can still press a key, and later as an Access
edition at $99–$149 with setup included.

---

## Should Talk2Me also write documents, meeting notes or run a CRM?

This was a follow-up question, checked on 27 November 2026. The prices below come from search results and
third-party pricing pages, not from each vendor's own page, so confirm them before quoting.

| Idea | Verdict | Why |
| --- | --- | --- |
| **Templates: speak, get a formatted document** (follow-up email, call notes, intake memo, PR description) | **Yes. Build it after the translation mode** | Fits the app, offline and $10. See below |
| Meeting recording and summaries | **No, not now** | Wispr Flow, free tools and consent laws, below |
| A simple CRM | **No** | Hosting, liability, and free incumbents, below |
| Speed-to-lead (instant replies to new leads) | **No** | A 24/7 server product, below |

**Meeting recording and summaries:**

- **Wispr Flow launched Notetaker on 5 August 2026.** It records without a bot, writes notes on decisions and
  assigned work, and is coming to Windows
  ([Wispr](https://wisprflow.ai/post/wispr-flow-notetaker),
  [9to5Mac](https://9to5mac.com/2026/08/05/wispr-flow-takes-on-ai-meeting-assistants-with-notetaker-its-first-product-beyond-dictation/)).
- **Free or cheap options are everywhere.**
  - Granola is $0 or $14 per user a month ([Granola](https://www.granola.ai/pricing)).
  - Fathom has a free plan ([Claap](https://www.claap.io/blog/fathom-pricing)).
  - About 50 free open-source apps in [our own survey](all-candidates.csv) already combine dictation and meeting
    notes.
- **Consent law.** About 12 US states need every party's consent to record, and a cross-state call generally
  follows the strictest rule ([Justia](https://justia.com/50-state-surveys/recording-phone-calls-and-conversations),
  [RecordingLaw](https://recordinglaw.com/united-states-recording-laws/)).
- **It is a large build.** It needs system-audio capture on three operating systems, speaker labels, and
  summaries of hour-long transcripts on a small model.

**A simple CRM:**

- **$10 once can't pay for running servers forever.** A CRM needs sync, backups and uptime.
- **It holds other people's personal data.** Breaches, privacy requests and security questionnaires follow. Law
  intake adds client confidentiality.
- **Buyers already have one, and the company picks it.** HubSpot's CRM is free for 2 users and 1,000 contacts
  ([HubSpot](https://www.hubspot.com/pricing/crm)). Law firms pay $150–$400 a month for Lawmatics
  ([TrustRadius](https://www.trustradius.com/products/lawmatics/pricing)). Clio's intake add-on is $59–$69 per user
  a month ([Clio](https://www.clio.com/ie/pricing/)).

**Speed-to-lead:**

- It answers new leads by text or call within minutes, day and night, so it runs on a server, not a desktop app.
- It needs SMS and phone accounts.
- GoHighLevel already bundles it from $97 a month, plus usage fees
  ([Automate the Journey](https://automatethejourney.com/blog/gohighlevel-pricing-plans-2026.html)).

**What to build instead: templates.**

- **How it works:** after a call, the user talks for 30 seconds. Talk2Me fills a saved structure and types the
  result into whatever app is open: Gmail, HubSpot, Clio, Google Docs, Notion or GitHub. No integrations are needed.
- **Why it fits:**
  - **No recording of other people**, so no consent problem.
  - **Nothing is stored on our servers**, so no CRM liability.
  - **It runs offline** and fits the $10 price.
- **The pain is real.** Salesforce's 2024 survey of 5,500 sales staff says non-selling work takes 70% of reps' time
  ([Salesforce](https://www.salesforce.com/news/stories/sales-ai-statistics-2024/)). That is a vendor's own survey.
- **It builds on what exists:**
  - snippets (a spoken trigger picks the template);
  - app rules (in HubSpot, use "call note"; in GitHub, use "PR description");
  - command mode;
  - the output guards.
- **The guard rule that earns trust:** a template may never invent a fact. Every name, number and date must come from
  the dictation. Anything not said is left as a visible blank, such as `[next step?]`.
- **Starter templates:**
  - Sales follow-up email.
  - Call note, with the next step and date.
  - Law intake memo: parties, dates, matter and conflicts to check.
  - Meeting recap typed from your own summary.
  - GitHub issue and PR description.
  - SOAP note. Only with careful claims; see the privacy notes.
- **It works with the pick.** "Speak Spanish after the call, get the English follow-up email."

**How to test a sales focus against the pick.** Run a third pre-order page next to the translation page: "Talk for 30
seconds after every call. Talk2Me writes the follow-up email and the CRM note." Use the same $10 price, the same
refund promise and the same 20-pre-orders-in-30-days pass mark. Sales channels would be r/sales and LinkedIn sales
creators. Whichever page reaches 20 first becomes the headline.

---

## Product changes for the pick

In build order. Rough effort is in brackets.

1. **Translation mode** (medium). The user picks "I speak ‹language›, type English" for a shortcut or for all
   dictation.
   - Transcribe in the pinned spoken language with a multilingual Whisper model (Small, Turbo or Large), then
     translate with the AI step.
   - Pinning matters because accented English can be detected as another language. Warn when the detected
     language differs.
   - It needs its own prompt in `talk2me-core/src/prompt.rs`; today's cleanup prompt says "do not … translate".
   - Use only the Polished 4B model or the user's own cloud key, never the Fast 1.5B model.
2. **Translation guard** (small to medium). Today `check_cleanup` in `guard.rs` would reject every translation as
   "rewritten". A new check should:
   - confirm that numbers, names, weekdays, negations and question marks survive;
   - keep the length check (it catches the injection case);
   - open the check view instead of inserting when a check fails.
3. **Check view** (medium). After inserting, show a small overlay with a back-translation in the speaker's
   language and one-key undo. Optionally, ask for confirmation before inserting into email. This answers the trust
   risk directly.
4. **Light-touch English mode** (small). For people who dictate in imperfect English: fix grammar and articles but
   keep their words. The existing "keep the words" guard already fits this. It also answers the AI-detection worry
   both the dyslexia and non-native groups raised.
5. **Onboarding path** (small). Ask "What language do you think in?", then download the right Whisper model plus
   the 4B model and switch the mode on. Show a 10-second demo: speak your language into an email, get English.
6. **Translation test set** (small). Add the 12 smoke-test cases to `talk2me-core/examples/eval_cleanup.rs`, then
   grow it to the 50-dictation set below.

Pricing stays at $10 once. Translation sits in the paid tier with the other AI features.

## Fix before any launch, whatever the niche

- **Privacy defaults must match the claims.**
  - A fresh install keeps the last 5 recordings (`history_limit = 5`).
  - Update checks are on by default.
  - The default cloud provider id is `openai`.

  Either change the defaults, or say "your voice and text are processed on your computer and never sent to us",
  not "nothing leaves your computer". Never claim "HIPAA compliant".
- **Sign and notarize the installers.** Gatekeeper and SmartScreen warnings read as danger to new buyers.
  `docs/LAUNCH_CHECKLIST.md` tracks this.
- **Lemon Squeezy is closed to new sign-ups and shuts down on 31 March 2027.** Use Stripe, Polar or Paddle (fixed in
  `docs/LAUNCH_CHECKLIST.md` and `license-server/README.md`).
- **Claims hygiene.** Don't say "Wispr-quality", "faster than Wispr" or a count of languages until tests back the
  claim.

---

## Cheapest tests, in order, with pass and kill marks

The thresholds are my own, chosen to match the 20-order bar used elsewhere in this research.

1. **Native-speaker quality test (1 week).** Record 50 spoken work messages in each of 5 languages: Spanish, Hindi,
   Portuguese, Mandarin and German. Run them through Whisper plus the Polished 4B model, and compare against the
   user's-own-key cloud path. Native speakers grade each output "would send", "would fix" or "wrong meaning".
   - Pass: at least 80% "would send", and no meaning error on a negation or number that the guard lets through.
   - Kill: below 60%. Then offer translation only with the user's own cloud key, or drop it.
2. **Pre-order page (2 weeks, can run alongside test 1).** A page with the headline above, a $10 pre-order and a
   full refund if it doesn't ship by a stated date. Promote it through helpful answers in r/expats and
   international-student groups, plus 10 LinkedIn or YouTube business-English creators who each get a free licence
   and an affiliate link.
   - Pass: 20 pre-orders in 30 days.
   - Kill: fewer than 5. Then lead with the general message and build the hands-free runner-up next.
3. **Control.** Run the general message ("Clean, formatted dictation in any app. $10 once. Works offline on Mac,
   Windows and Linux.") on the same channels. If it converts better, keep it as the lead and make translation a
   feature, not the headline.
