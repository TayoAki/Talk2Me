# Privacy positioning and competitor gaps

Research date: 27 November 2026. Every price was read from a live page on that date unless the row says otherwise.
"Unverified" means the figure comes from a reseller, a competitor's blog or a search excerpt, and the vendor's own page was not read.

## Bottom line

**Q1. Is "private by design: nothing you say leaves your computer" the strongest differentiator, and for whom?**

- **Not for privacy-sensitive professionals at $10. Verdict: REJECT as the lead niche.** These professionals already spend real money,
  but they spend it on a different product: cloud note writers that come with a signed BAA, such as Freed ($39–$119 a month),
  Mentalyc ($15–$120), Upheal ($39) and SimplePractice Note Taker ($35), plus Dragon ($699–$800 desktop, about $79–$99 a month
  for Dragon Medical One). What they pay for is compliance paperwork, templates for structured notes, EHR hand-off and vocabulary
  for their field. Whether processing is offline matters much less.
- Verified first-hand demand from these professionals for *offline dictation* is thin. In about 18 months of Hacker News, Product Hunt
  and news coverage I found around a dozen relevant posts and none that named a budget. Meanwhile at least 15 small vendors already sell
  "on-device dictation, no BAA needed" to doctors and lawyers (Voibe, StarWhisper, Weesper, HyperWhisper, Superwhisper and others).
  This niche has more sellers than visible buyers.
- **Privacy is a strong *supporting* claim for general buyers.** That means people who already dictate, dislike Wispr Flow's cloud
  processing and on-by-default screen context, and use Windows or Linux. On Windows the built-in voice typing runs online, and Linux
  has no built-in dictation. On Apple silicon Macs, Apple's own dictation already runs on the device for free, so privacy alone wins
  nothing there.
- If this niche is ever pursued, the evidence points to a separate professional edition at about **$99–$199 one-time** (where Voibe,
  Weesper and Superwhisper sit), or $15–$40 a month like note tools. Its features would be medical and legal vocabulary, a no-history
  mode and a documented data-flow pack. At $10 the price cannot pay for the security questionnaires and compliance questions these
  buyers send.

**Q2. What do users dislike about Wispr Flow and its paid rivals?**

Ranked by how often each theme came up in 34 dated complaints (tally below):

1. **Privacy and cloud processing** (13): transcription always runs in the cloud, screen context is on by default, app and URL
   tracking was found in April 2026, the training rules are unclear, and there was the screenshot controversy.
2. **Subscription price and paywalls** (10): $12–$15 a month "for software that runs on my Mac", weekly word caps, and users who
   cancelled to move to free or one-time apps.
3. **Accuracy and quality regressions** (5).
4. **Speed and internet dependence** (4).
5. **No Linux app** (4).
6. **Resource use and stability on Windows** (3): about 800 MB of RAM in Electron, and crashes.
7. **Vague free-tier limits** (3): numeric caps were removed on 1 November 2026.

**Lead claim for general buyers:** *"Clean, formatted dictation in any app. $10 once. Works offline on Mac, Windows and Linux."*
Price is the hook. Running on the computer is the reason it can cost $10 once, and it is also the privacy proof. Don't say
"Wispr-quality" or "nothing leaves your computer" until the product changes listed below ship and you have tested them.

## How this was done, and its limits

- Live pricing pages were fetched for Freed, Heidi, Upheal, Mentalyc, SimplePractice, Philips SpeechLive, Wispr Flow, Superwhisper
  (docs), VoiceInk, Willow, Aqua, Spokenly and Voibe. I also read Wispr's privacy summary, privacy policy, data-controls page,
  Context Awareness doc and free-tier doc.
- Complaints came from the Hacker News Algolia API (verbatim text, exact dates), Wispr Flow's US App Store reviews (the 500 most recent,
  21 Oct–26 Nov 2026, through Apple's public review feed), Product Hunt reviews, an independent technical write-up and news coverage.
- **Reddit could not be read.** reddit.com blocks automated fetching, and the search tool returned no reddit.com pages. The Reddit
  quotes below come from a vendor's page that links the threads, and they are marked as secondary. This is the largest gap: r/therapists,
  r/medicine, r/LawFirm and r/Lawyertalk were not checked directly. The demand count in Q1 is therefore a lower bound.
- The shared web-search budget ran out near the end. Finance/HR and government/defense contractors were **not researched** beyond
  general reasoning, and I say so where it matters.
- Many pages in this market are competitors' SEO blogs (Voibe, Voicy, Spokenly, EmberType, ModelPiper and others). I used them only
  for leads, or labelled them as such.
- Wispr Flow is popular. 427 of the last 500 iOS reviews are five stars, and it rates 4.8 from 84 reviews on Product Hunt. The complaints
  below come from a minority, but it is the minority a cheap offline app can win.

---

# Q1. Privacy-sensitive professionals

## 1. What they pay today

| Product | Buyer | Price | Where it runs | Compliance advertised |
| --- | --- | --- | --- | --- |
| Dragon Professional v16 | General professionals | $699 list (CDW $685.99; Amazon $699 as of 18 Jun 2026). Unverified: retailer listings only, and Nuance's page shows no price | Windows PC (on-device per third-party guides) | – |
| Dragon Legal v16 | Lawyers | $799.99 (Staples, via search; unverified) | Windows PC | – |
| Dragon Legal Anywhere | Lawyers | About $65/month or $780/year (reseller StartStop; CDW $794–$796). Unverified | Cloud (Microsoft Azure) | "secure encryption methods throughout the workflow"; hosted on "a HITRUST CSF certified hosting infrastructure"; "encrypted in transit and at rest" |
| Dragon Medical One | Clinicians | $99, $89 or $79 per month on 1-, 2- or 3-year terms, plus about $525 setup. Reseller figures reported by Voibe, "re-verified 2026-09-05". Microsoft publishes no price. Unverified | Cloud | Not read |
| Microsoft Dragon Copilot (formerly DAX) | Health systems | No public price. The list price was cut from 1 May 2026. Reported $604.80–$1,512 per user per month (unverified) | Cloud, ambient | Not read |
| Abridge | Health systems | Quote only. Estimates of about $208–$600 per clinician per month (unverified) | Cloud, ambient | Not read |
| Freed | Clinicians, including therapists | Starter $39 (40 notes/month); Core $59/$79; Premier $104/$119; Groups custom | Cloud | "HIPAA-compliant, SOC2 Type 1 & 2 certified, and HITECH-compliant"; BAA named only on Groups |
| Heidi | Clinicians | One free seat; Clinician and Teams prices not published | Cloud | Pricing page only links to HIPAA and Trust Center pages |
| Upheal | Therapists | Free; AI Notes $39/month; EHR $1/session; EHR Pro $99/month (Black Friday half price until 4 Dec 2026) | Cloud | "100% HIPAA compliant"; "All recordings deleted by default"; opt out of training |
| Mentalyc | Therapists | $14.99–$119.99/month (40 to 330 notes); Team $49.99–$59.99 per seat | Cloud | HIPAA, SOC 2 Type II, "Consent forms and BAA (HIPAA)" on every plan; "audio deleted once the note is ready" |
| SimplePractice Note Taker | Therapists | $35/month add-on (on top of the EHR at $49–$99/month) | Cloud | HIPAA and HITRUST badges, BAA page |
| TheraPro | Therapists | $19/month, or $14 billed annually (third-party blog, Oct 2026; unverified) | Cloud | – |
| Berries, SimplePractice, Blueprint | Therapists | "generally charge $19 to $99 per month" (NPR, 26 May 2026) | Cloud | – |
| Philips SpeechLive | Lawyers | $21.90, $47.80 or $54.00 per user per month, billed annually ($76.80 from 2027); human transcription $1.39/min | Cloud | Dictations kept 30 days, then deleted |
| BigHand | Law firms | Quote only | – | – |

Vendors that sell **on-device** dictation to these professionals:

| Product | Price | What it claims |
| --- | --- | --- |
| Voibe (Mac, Windows) | $9.90/month, $99/year or $199 lifetime | On-device mode or "zero-retention cloud"; "BAA available on request"; its own page admits "No SOC 2 or ISO 27001 attestation" |
| Superwhisper | Free local; Pro $8.49/month, $84.99/year or $249.99 lifetime | "Nothing you dictate leaves your device" (free plan) |
| Weesper Neon Flow (Mac, Windows) | €5/month, €45/year or €99 lifetime | "inherent GDPR compliance"; offline dictation "satisfies solicitor-client privilege requirements"; confidentiality "Guaranteed" (overclaims; see section 4) |
| StarWhisper (Windows) | Free (2,000 words/week); Pro $10/month or $80/year | "Patient notes never leave your machine"; "BAA required: No", while also offering an OpenAI API option |
| HyperWhisper | Free local app | "Not HIPAA-compliant; no BAA" (honest framing) |
| Also targeting doctors or lawyers with on-device dictation | – | Spokenly, OpenWhispr, MetaWhisp, LumeVoice, Resonant, EmberType, Avaan, DictaFlow, Dictation Daddy, Sprecho, Yaps, Voicy |

What the table shows: real money (about $20–$120 a month per clinician, $699+ for Dragon) goes to tools that **write the note** or
come with **signed compliance paperwork**. The on-device dictation segment exists, but it is crowded with small vendors who all make
the same claim, and none of them publishes sales figures.

## 2. Purchase-intent evidence

Target was 15–25 recent posts from these professionals asking for offline or private dictation. What could be verified:

| Date | Who | What they said | Link | Signal |
| --- | --- | --- | --- | --- |
| 2025-08-04 | HN user whose wife is in a medical practice | "Macs have pretty decent on-device transcription these days. That's what I set up for my wife and her practice's owner for dictation because a whole lot of privacy issues disappear with that setup." | [HN](https://news.ycombinator.com/item?id=44786743) | Real adoption, but of the **free** built-in tool |
| 2025-03-04 | HN user describing their own clinical dictation (older than 12 months) | "I use dragon dictation with one of the Philips microphones and it makes enough mistakes that I would probably spend the same time editing/proofing." | [HN](https://news.ycombinator.com/item?id=43255793) | Pays for Dragon; accuracy is the pain |
| 2026-02-18 | Founder of Resonant (seller) | "My dad's a doctor who dictates patient notes… most tools are capturing screenshots, running OCR, training on your speech patterns" | [HN](https://news.ycombinator.com/item?id=47060270) | Seller, not buyer |
| 2026-02-20 | HN user building a local app (seller) | "I usually dictate for 2 to 3 hours everyday in Dragon dictation… local AI models can give you the same quality as Wispr Flow with complete privacy and without the ongoing subscription cost." | [HN](https://news.ycombinator.com/item?id=47088339) | Seller; heavy Dragon user |
| 2026-05-26 | NPR: client Molly Quinn, therapist Marisa Cohen, ethicist Kellie Owens | "Tech companies shouldn't be in the room." / "It's essentially a third party." / "There are plenty of systems that are fully HIPAA compliant that still experience major data breaches." Another therapist on AI notes: "It's given me my life back." | [NPR via KPCW](https://www.kpcw.org/npr-news/2026-05-26/therapists-are-using-ai-to-take-notes-is-it-a-useful-tool-or-a-breach-of-trust) | Trust concern is real; adoption is too |
| ~2026-05 (Product Hunt: "6mo ago") | Wispr Flow reviewer | "A more explicit offline or privacy-first mode would make it easier to recommend for sensitive work." | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Wants local mode for sensitive work |
| 2026-08-10 | HN user with clients | "I'm absolutely unwilling to expose me or my clients to this exact problem. The solution (theoretically) is a purely local note taker, but I haven't found one that's any good." | [HN](https://news.ycombinator.com/item?id=49243813) | Intent, but for meeting notes, not dictation |
| 2026-08-16 | HN user whose wife is a doctor | "my wife is a doctor and has gone from using AI scribes back to manually typing out notes and has multiple friends who've done the same." | [HN](https://news.ycombinator.com/item?id=49319326) | Scribe fatigue; a possible opening for dictation |
| 2026-08-29 | HN commenter on a therapy-notes launch | "Are you processing the transcription and synthesis through local models for HIPAA/BAA compliance, or running PII redaction before hitting cloud APIs?" | [HN](https://news.ycombinator.com/item?id=49488875) | Buyer-style diligence question |
| 2026-11-03 | HN user at a company | "I couldn't use them with work unless it was an approved vendor; we use Wispr Flow though" | [HN](https://news.ycombinator.com/item?id=50350013) | Companies approve *vendors*; Wispr passes |
| 2026-11-08 | HN user | "There are already HIPAA-compliant AI systems in place. My doctor uses an AI transcription service for her patient interviews." | [HN](https://news.ycombinator.com/item?id=50416114) | Cloud with HIPAA is accepted |
| 2025-03-20, updated 2026-06-01 | Freedom of the Press Foundation security trainer | Uses "offline transcription tools that run on my device" such as Whisper for topics "too sensitive to entrust to a third party" | [FPF](https://freedom.press/digisec/blog/advice-column-should-i-be-concerned-about-ai-transcription-tools/) | Journalists: interview transcription, not live dictation |
| Undated (secondary) | r/therapists, u/AI-Cautious LMFT, quoted by Twofold | "Recording isn't stored—anonymized transcripts limit subpoenas." | [Reddit thread](https://www.reddit.com/r/therapists/comments/1aus0ic/ai_for_notes/) via [Twofold](https://www.trytwofold.com/blog/reddit-therapist-scribe-review) | Storage and subpoena worry; **not opened** |
| Undated (secondary) | r/therapists, quoted by Twofold | Freed: "HIPAA-compliant with a BAA." / "Twofold was less than half the price of Freed" | [Thread 1](https://www.reddit.com/r/therapists/comments/1esdmrw/just_tried_out_freed_ai_soap_note_generation_holy/), [Thread 2](https://www.reddit.com/r/therapists/comments/1ks00q1/best_ai_platform_for_notes/) | Therapists buy cloud scribes and compare prices; **not opened** |

Statistics (weakest evidence, but consistent):

- APA 2025 survey of 1,742 psychologists: **67%** worry about data breaches from AI tools (59% in 2024). 56% used AI for work in the
  past year ([APA](https://www.apa.org/news/press/releases/2025/12/psychologists-ai-use-concerns)).
- AMA 2026 survey: **41%** of physicians say AI will harm patient privacy, and 86% call data privacy critical to adoption
  ([AMA report](https://www.ama-assn.org/system/files/physician-ai-sentiment-report.pdf?stream=top); figures via search excerpt).
- ABA TechReport (2024 data): **47%** of lawyers name data privacy and security as a concern
  ([LawNext](https://lawnext.com/2025/03/aba-tech-survey-finds-growing-adoption-of-ai-in-legal-practice-with-efficiency-gains-as-primary-driver.html)).
- KFF via NPR: about **77%** of Americans worry how AI systems would store and use their health information.

Reading: the worry is widespread, but the behavior it produces is "buy a cloud tool with a BAA" or "use Apple's free dictation".
It is not "pay for an offline dictation app". No post I could verify asked for a paid offline dictation app and named a budget.

## 3. Legal reality: what on-device processing does and does not buy

**HIPAA (US health).** A business associate is someone who, on behalf of a covered entity, "creates, receives, maintains, or transmits
protected health information" ([45 CFR 160.103](https://www.law.cornell.edu/cfr/text/45/160.103)). HHS's FAQ says "the mere selling or
providing of software to a covered entity does not give rise to a business associate relationship if the vendor does not have access to
the protected health information", but a vendor that "hosts the software containing patient information on its own server or accesses
patient information when troubleshooting" is one ([HHS FAQ 256](https://www.hhs.gov/hipaa/for-professionals/faq/256/is-software-vendor-business-associate/index.html);
the page blocks automated fetching, so this wording comes from a search excerpt). So:

- With speech and cleanup both local, **Talk2Me does not need a BAA**, as long as the company never receives transcripts, audio or logs
  that contain them, including through support tickets or crash reports.
- The clinic still owns its Security Rule duties on its own laptop: a "Risk analysis (Required)" of risks to its ePHI
  ([45 CFR 164.308](https://www.law.cornell.edu/cfr/text/45/164.308)), plus access control and encryption. **Talk2Me currently saves the
  last 5 recordings as WAV files with their transcripts by default** (`history_limit = 5`, `recording_retention_period = PreserveLimit` in
  `app/src-tauri/src/settings.rs`). That is patient data at rest that the clinic would have to account for.
- If the user turns on their own cloud API key, text (and, in command mode, the selected text and window title) goes to that provider.
  The user then needs their own BAA with that provider. OpenAI, for example, offers one only to eligible API organizations
  ([OpenAI help](https://help.openai.com/en/articles/8660679-how-can-i-get-a-business-associate-agreement-baa-with-openai)).
- There is no such thing as "HIPAA certified" software. HHS "does not endorse or otherwise recognize private organizations'
  'certifications'" ([HHS FAQ](https://www.hhs.gov/hipaa/for-professionals/faq/are-we-required-to-certify-our-organizations-compliance-with-the-standards/index.html); search excerpt).

**GDPR (EU and UK).** A processor must be "a separate entity" that is "processing personal data on the controller's behalf". If the
controller "decides to process data itself, using its own resources… this is not a processor situation" (EDPB Guidelines 07/2020,
paras 76 and 78, [PDF](https://www.edpb.europa.eu/system/files/documents/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf)).
Fully local processing means Talk2Me is not the customer's processor for dictated content, so no DPA is needed for that content. The
customer is still the controller, with Article 32 security duties. Talk2Me is still a controller for its own purchase and licence data.
None of this makes a product "GDPR compliant" by itself.

**Legal privilege and confidentiality.** ABA Formal Opinion 512 (29 July 2024) applies the confidentiality rule (Rule 1.6) to generative
AI. It says informed consent is needed before putting client information into self-learning tools, and boilerplate consent in engagement
letters is not enough ([ABA Business Law Today](https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-october/aba-ethics-opinion-generative-ai-offers-useful-framework/)).
In *United States v. Heppner* (S.D.N.Y., 10 and 17 Feb 2026), Judge Rakoff held that documents a defendant generated with a consumer
cloud AI were not privileged, pointing to the provider's terms allowing data use and disclosure
([Proskauer](https://www.proskauer.com/alert/sdny-addresses-privilege-and-work-product-implications-of-using-unsecured-public-AI-tools),
[Lawfare](https://www.lawfaremedia.org/article/ai-and-privilege-after-united-states-v.-heppner)).
Local processing avoids the third-party-disclosure problem, which is a real advantage. But privilege depends on facts and on how the
lawyer uses the tool, so no vendor can promise it.

**Journalists.** Freedom of the Press Foundation advises keeping sensitive audio off third-party services and uses on-device Whisper itself
([FPF](https://freedom.press/digisec/blog/advice-column-should-i-be-concerned-about-ai-transcription-tools/)). Their need is mostly
transcribing recorded interviews, which Talk2Me does not do.

**Advertising law.** The FTC treats broken privacy promises as deception under Section 5. Its January 2024 post says companies must keep
their privacy and confidentiality commitments ([FTC](https://www.ftc.gov/policy/advocacy-research/tech-at-ftc/2024/01/ai-companies-uphold-your-privacy-confidentiality-commitments)).
Zoom settled over a false "end-to-end encryption" claim in 2020 ([Federal Register](https://www.federalregister.gov/documents/2020/11/13/2020-25130/zoom-video-communications-inc-analysis-to-aid-public-comment)).
BetterHelp paid $7.8 million in 2023 for sharing health data it had promised to keep private
([FTC](https://ftc.gov/news-events/news/press-releases/2023/03/ftc-ban-betterhelp-revealing-consumers-data-including-sensitive-mental-health-information-facebook)).
An absolute claim such as "nothing leaves your computer" must be literally true in the default configuration. That includes update
checks, model downloads and crash reports.

### Claims a $10 vendor can and cannot make

| Safe if true and tested | Avoid |
| --- | --- |
| "Speech recognition and AI cleanup run on your computer. Your audio and text are never sent to us." | "HIPAA compliant", "HIPAA certified", "HIPAA-ready" |
| "We never receive your dictation, so we have nothing to store, share or train on." | "GDPR compliant" as a product property |
| "Works with no internet connection once models are downloaded. Check it yourself with your firewall." | "Protects attorney-client privilege", "Confidentiality guaranteed" |
| "If you add your own cloud AI key, your text goes to that provider under your agreement with them." | "No BAA needed" said as legal advice. Instead say "we never receive PHI; ask your compliance officer" |
| "The app connects to the internet only to check for updates and download models, and you can turn both off." | "Nothing leaves your computer" while update checks are on by default |
| "Recordings are not saved unless you turn history on." | "Military-grade", "bank-level", "secure" with nothing behind it |

## 4. Fit gaps for professional use

- **They want notes written, not just dictation.** The money goes to session-to-note tools with SOAP, DAP and BIRP templates (Freed,
  Mentalyc, Upheal, SimplePractice). Talk2Me inserts text at the cursor and has no note templates.
- **EHR integration.** Freed Premier advertises "EHR push integration", Heidi Teams lists EHR integration, and Dragon Medical One is
  built around the EHR. Talk2Me has none, though typing into the EHR's text box works.
- **Vocabulary for their field.** General speech models do worse on clinical terms. A vendor benchmark (Corti, competitor-reported)
  put medical-term WER at 17.4% for Whisper and 18.9% for Parakeet
  ([VentureBeat](https://venturebeat.com/ai/cortis-new-symphony-for-speech-to-text-model-beats-openai-at-medical-terminology-accuracy-highlighting-the-value-of-specialized-ai/)).
  A 2024 paper found errors on clinical entities higher than the overall WER suggests ([arXiv](https://arxiv.org/html/2406.12387v1)).
  In 2024 the AP reported Whisper inventing text in medical transcripts, including fictional drugs
  ([AP via ABC](https://abcnews.go.com/US/wireStory/researchers-ai-powered-transcription-tool-hospitals-invents-things-115170291)).
  Dragon's selling point is exactly this vocabulary.
- **Trust paperwork.** Buyers expect SOC 2 reports, BAAs, security questionnaires and approved-vendor status. Wispr Growth, Aqua Max,
  Willow Business and Mentalyc all sell this. At $10 there is no budget for it.
- **Free substitutes.** Apple silicon Macs run dictation on the device for supported languages
  ([Apple](https://support.apple.com/en-am/guide/mac-help/mh40584/mac)). Heidi gives one free seat. OpenWhispr and Spokenly are free and local.

## 5. Gate 0 scorecard (adapted to software)

| Check | Result | Evidence |
| --- | --- | --- |
| 1. 20+ recent purchase-intent signals for *offline dictation* from these professionals | ❌ | About 12 relevant items in 18 months, mostly sellers or bystanders, none with a stated budget. Reddit could not be checked |
| 2. Competitors with public prices | ✅ (saturated) | Dragon $699–$800; Voibe $199 lifetime; Weesper €99; Superwhisper $249.99; StarWhisper $10/month; more than 15 on-device vendors on the same keywords |
| 3. Margin at $10 | ❌ for this niche | Software margin is near 100%, but one hour answering a compliance question uses up several sales. Professionals expect documentation and support |
| 4. Nameable watering holes | ✅ | r/therapists, r/psychotherapy, r/medicine, r/LawFirm, r/Lawyertalk, APA, ABA Law Practice Division, SimplePractice users |

**Verdict: REJECT** the privacy-professionals niche as the lead market for the $10 app. The deciding reasons:
(1) their money goes to note writers with BAAs, not to offline dictation;
(2) verified intent is thin while sellers are many;
(3) the product is missing note templates, field vocabulary and EHR hand-off;
(4) the $10 price cannot pay for the trust work.

**Price this niche would support:** about $99–$199 one-time for an on-device professional edition (Weesper €99, Voibe $199,
Superwhisper $249.99, Dragon $699–$800), or $15–$40 a month for tools that write the note. This is a **research slot for a separate
product**, not for the current app. Finance/HR and government/defense contractors were not researched. My expectation, untested, is
that those buyers buy through IT procurement and need signed installers, SBOMs and vendor approval more than a low price.

---

# Q2. What users dislike about Wispr Flow and paid rivals

## 1. Wispr Flow today (read 27 Nov 2026)

| Topic | What Wispr's own pages say |
| --- | --- |
| Pricing ([pricing](https://wisprflow.ai/pricing)) | Free: "Limited words per week". Pro: $15/user/month, or $12 billed annually. Growth: $23 or $33 monthly, $18 or $26 annually (the page does not label which is struck through); adds "org-wide HIPAA enforcement with a signed BAA". Enterprise: custom. "SOC 2 Type II and ISO 27001 certified" |
| Platforms | Dictation on Mac, Windows, iPhone and Android. No Linux; a community repackaging exists ([HN](https://news.ycombinator.com/item?id=48436738)) |
| Free-tier limit | Numeric caps dropped on 1 Nov 2026: "2,000/week on desktop" became "Limited words per week" ([PricingSaaS](https://pricingsaas.com/news/article/wispr-flow-drops-numeric-free-plan-limits-makes-pro-meetings-unlimited)). The help article says the allowance "differs by platform and account" and that past it "new dictations are blocked until the reset or until you upgrade" ([docs](https://docs.wisprflow.ai/articles/4760791189)) |
| Cloud | "Transcription always happens in the cloud." Audio is "deleted as soon as it's transcribed, unless you've turned on Dictation cloud storage" ([privacy summary](https://wisprflow.ai/privacy)) |
| Screen context ([doc](https://docs.wisprflow.ai/articles/4678293671-feature-context-awareness)) | Context Awareness is "on by default on Mac and Windows". Desktop context "can include app information, on-screen text, conversation text and participants". A separate screenshot option (off by default) means "Flow takes and sends a screenshot during dictation to read names." Screenshots "can remain in local dictation history" |
| Privacy policy (last updated 19 Aug 2026) ([policy](https://wisprflow.ai/privacy-policy)) | "we may collect limited, relevant content from the specific app in use (such as the text on the screen)". With third-party LLM providers, content "is generally deleted within 30 days, subject to the provider's applicable retention practices" |
| Data controls (last updated 18 Aug 2026) ([page](https://wisprflow.ai/data-controls)) | "Wispr always maintains zero data retention agreements with all third-party AI providers", but "Notetaker briefs" use providers "not covered by zero data retention". This contradicts the policy's "within 30 days". Training: data "may be used to evaluate, train, or improve AI models" if allowed. The setting "was previously called 'Privacy Mode'". Growth and Enterprise have training "off by default and locked". **The default for Free and Pro is not stated** on these pages |
| Independent findings (Apr 2026) | A user's log analysis of v1.4.752 found 1,688 app and URL events in 30 hours, accessibility-tree reads of up to 36,191 characters, and hourly `POST /history/upload` even with "Usage data sharing" off. Hosts included Baseten, Segment, Datadog, PostHog and Sentry ([write-up](https://wensenwu.com/thoughts/wispr-flow-investigation), [HN](https://news.ycombinator.com/item?id=47781148)). No network interception was done |
| The 2025 "screenshot" controversy | Widely retold: a Reddit user found active-window images being uploaded, was banned from the community, and the company later apologized. I found **no primary source with dates**. The retellings are by competitors ([EmberType](https://embertype.com/blog/the-day-wispr-flow-banned-a-user/), [ModelPiper](https://modelpiper.com/blog/wispr-flow-privacy-incident)). Treat it as unverified folklore that still shapes perception |
| Other signals | Trustpilot shows the profile as removed: "goes against our guidelines and is no longer visible" ([Trustpilot](https://www.trustpilot.com/review/wisprflow.ai)). Funding: $81M by Nov 2025, then a reported $280M Series B at $2B in Aug 2026 ([Wikipedia](https://en.wikipedia.org/wiki/Wispr_Flow), citing Reuters) |

## 2. Complaints (dated, linked)

"B" marks a builder of a competing app, who has a reason to complain.

| # | Date | Product | Quote (verbatim) | Source | Themes |
| --- | --- | --- | --- | --- | --- |
| 1 | 2025-08-03 | Wispr | "I'd love to switch to a local-only app and ditch the $15/mo sub" | [HN](https://news.ycombinator.com/item?id=44775933) | Price, privacy |
| 2 | 2025-08-19 | Wispr | "poor transcriptions (oh THATS why they're fast) drove me back to Superwhisper" | [HN](https://news.ycombinator.com/item?id=44950642) | Accuracy |
| 3 | 2025-10-31 | Wispr | "All your data is sent to the cloud (you certainly want your company's approval before using) - $12/mo subscription??" (B) | [HN](https://news.ycombinator.com/item?id=45778006) | Privacy, price |
| 4 | 2025-12-03 | Wispr | "Wispr Flow and HyperWhisper don't support Linux." (B) | [HN](https://news.ycombinator.com/item?id=46134966) | Linux |
| 5 | 2025-12-14 | Wispr | "I really liked wisprflow on my mac but my daily driver is Manjaro KDE." | [HN](https://news.ycombinator.com/item?id=46268453) | Linux |
| 6 | 2026-01-05 | Wispr | "I used to use Wispr Flow but did not like the non-local aspect, and having yet another subscription, so I switched to VoiceInk" | [HN](https://news.ycombinator.com/item?id=46497820) | Privacy, price (switched) |
| 7 | 2026-01-30 | Wispr | "My main gripe with Wispr Flow is that it's slow and does the entire transcription in one pass after you finish speaking." | [HN](https://news.ycombinator.com/item?id=46824506) | Speed |
| 8 | ~2026-02 (PH "9mo ago") | Wispr (Windows) | "it's electron based and uses 800 megabytes of RAM" / "the latest version from the Microsoft store just crashes" / "That taking screenshots thing was inexcusable." | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Resources, privacy |
| 9 | 2026-04-15 | Wispr | Log analysis: app and URL tracking, accessibility-text capture, hourly uploads with sharing off | [Write-up](https://wensenwu.com/thoughts/wispr-flow-investigation) | Privacy |
| 10 | ~2026-04 (PH "7mo ago") | Wispr | "needs explicit language around what 'improving our models' means under CCPA" | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Privacy |
| 11 | 2026-04-26 | Wispr | How-To Geek: "relatively high system resources", startup delays, "occasional issues with punctuation and grammar" (quoted via Wikipedia) | [How-To Geek](https://www.howtogeek.com/i-tried-7-voice-typing-apps-on-windows-and-speechify-stood-out-for-an-important-reason/) | Resources, accuracy |
| 12 | 2026-05-19 | Wispr | "Wisprflow is not $12/month better than ios. I'd much rather have 'cheap, dependable, and good enough' over oligarch pricing for what used to be a one time software purchase any day." | [HN](https://news.ycombinator.com/item?id=48198223) | Price |
| 13 | 2026-05-20 | Wispr | "It requires a constant internet connection to function and cannot be used offline." | [HN](https://news.ycombinator.com/item?id=48204030) | Internet |
| 14 | ~2026-05 (PH "6mo ago") | Wispr | "A more explicit offline or privacy-first mode would make it easier to recommend for sensitive work." | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Privacy |
| 15 | 2026-06-07 | Wispr | "Wanted to try Wispr Flow but they don't have a linux distro yet." | [HN](https://news.ycombinator.com/item?id=48436738) | Linux |
| 16 | 2026-06-14 | Wispr, Willow | "many of these dictations app opt you into Context awareness, which means your entire page contents get streamed to their server" (B) | [HN](https://news.ycombinator.com/item?id=48531184) | Privacy |
| 17 | 2026-06-15 | Wispr | "Word Error Rate rose from 9.0% to 11.2%" on the same 525 clips a month apart (B) | [HN](https://news.ycombinator.com/item?id=48548002) | Accuracy |
| 18 | 2026-07-07 | Wispr, Aqua | "I'm on Linux, and can't use Aqua, Whipsrflow etc..." | [HN](https://news.ycombinator.com/item?id=48825023) | Linux |
| 19 | 2026-07-19 | Aqua | "I didn't like paying the money and sending sensitive topics and screenshots into the cloud" | [HN](https://news.ycombinator.com/item?id=48971073) | Privacy, price |
| 20 | ~2026-08 (PH "3mo ago") | Wispr | "it can be a little heavy on system resources when running in the background all day." | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Resources |
| 21 | ~2026-08 (PH "3mo ago") | Wispr | "the current non-streaming mode feels slow for longer content." | [Product Hunt](https://www.producthunt.com/products/wisprflow/reviews) | Speed |
| 22 | 2026-08-17 | Wispr | "Just canceled my WisprFlow subscription a few days ago to switch to a open source, free, local alternative." | [HN](https://news.ycombinator.com/item?id=49334327) | Price (switched) |
| 23 | 2026-09-17 | Wispr | "I switched from Superwhisper->WisprFlow->Spokenly->Fieldwork and found WisprFlow the least accurate of the 4." | [HN](https://news.ycombinator.com/item?id=49747122) | Accuracy |
| 24 | 2026-10-12 | Wispr | "I was a annual plan subscriber, but i think they are cost cutting on inference and all of the features… got severely degraded" (B) | [HN](https://news.ycombinator.com/item?id=50052237) | Accuracy |
| 25 | 2026-10-12 | Wispr | "quite good, but a bit pricey for my taste" | [HN](https://news.ycombinator.com/item?id=50051742) | Price |
| 26 | 2026-10-30 | Wispr (iOS) | "There's a hard cap of 5 minutes per session" | [App Store](https://apps.apple.com/app/id6497229487) | Limits |
| 27 | 2026-11-02 | Wispr | "please don't turn into WisprFlow where they route the voice metadata, unbeknownst to many, to a third party partner" | [HN](https://news.ycombinator.com/item?id=50341325) | Privacy |
| 28 | 2026-11-04 | Wispr (iOS) | "The app is kind of costly. Unfortunately, you don't find out about it until after you've signed up" | [App Store](https://apps.apple.com/app/id6497229487) | Price |
| 29 | 2026-11-07 | Wispr (iOS) | "it just started loading and essentially said that it needs to connect to the internet… lags and/or crashes" | [App Store](https://apps.apple.com/app/id6497229487) | Internet |
| 30 | 2026-11-08 | Wispr (iOS) | "Why does Apple… state that Wispr Flow can access and store anything I've ever typed?" | [App Store](https://apps.apple.com/app/id6497229487) | Privacy |
| 31 | 2026-11-11 | Wispr (iOS) | "I got an alert saying that I would have to Start paying $15 a month to continue." | [App Store](https://apps.apple.com/app/id6497229487) | Price, limits |
| 32 | 2026-11-15 | Wispr (iOS) | "why do you have to pay for more words that's dumb." | [App Store](https://apps.apple.com/app/id6497229487) | Price, limits |
| 33 | 2026-11-19 | Wispr (iOS) | "They use your voice and data for training ai models" | [App Store](https://apps.apple.com/app/id6497229487) | Privacy |
| 34 | 2026-06-23 | Wispr | "didn't like how it was cloud only. Every thought sent to their servers for transcription." (B) | [HN](https://news.ycombinator.com/item?id=48653077) | Privacy |

The App Store rows come from Apple's public review feed for app id 6497229487, US store, most recent first.

Paid rivals, in brief:

- **Superwhisper:** "I found Superwhisper to be slow" ([HN, 2025-07-01](https://news.ycombinator.com/item?id=44432703));
  "superwhisper too clever" ([HN, 2026-02-17](https://news.ycombinator.com/item?id=47042753)).
- **MacWhisper:** "kinda of a buggy mess now" ([HN, 2026-06-14](https://news.ycombinator.com/item?id=48533220));
  "floored to learn how expensive the Pro option is" ([HN, 2026-06-14](https://news.ycombinator.com/item?id=48529911));
  "frustrated by its slow development and lack of focus" ([HN, 2026-07-28](https://news.ycombinator.com/item?id=49081002)).
- **VoiceInk:** Mac only, macOS 15 or later ([pricing](https://tryvoiceink.com/pricing)).
- **Subscriptions in general:** "So why are Willow ($144/year), Wisprflow ($120/year), and SuperWhisper ($120/year) all subscriptions?"
  (B, [HN, 2025-11-14](https://news.ycombinator.com/item?id=45923353)).

### Tally by theme (34 complaints; one complaint can count under more than one theme)

| Rank | Theme | Count | Of which from users, not builders | Can a $10 offline app win it? |
| ---: | --- | ---: | ---: | --- |
| 1 | Privacy: cloud-only, screen context, tracking, training | 13 | 10 | **Yes**, if the defaults back it up (see the changes below) |
| 2 | Subscription price and paywalls | 10 | 9 | **Yes**, but free local apps compete here too |
| 3 | Accuracy and quality regressions | 5 | 3 | **Partly.** A local model avoids silent regressions; the small local cleanup model has to prove itself |
| 4 | Speed and internet dependence | 4 | 4 | **Yes** for offline; speed needs live partials |
| 5 | No Linux | 4 | 3 | **Yes.** Wispr, Aqua and VoiceInk have no Linux app |
| 6 | Resource use and Windows stability | 3 | 3 | **Yes** if measured. Talk2Me is Tauri, not Electron |
| 7 | Vague free-tier caps and 5-minute sessions | 3 | 3 | **Yes.** No caps |

## 3. What paid rivals charge (read 27 Nov 2026)

| Product | Price | Platforms | Local? |
| --- | --- | --- | --- |
| Wispr Flow | Pro $15/month or $12 billed annually; Growth (with BAA) $18–$33 | Mac, Windows, iOS, Android | No |
| Willow | Pro $15 or $12; Business (HIPAA) $35 or $28 | Mac, iOS, Windows (Android coming) | No claim |
| Aqua | Pro $12 or $10; Max (with BAA) $24 or $19; free 2,000 words | Mac, Windows, iOS, Android | No claim |
| Monologue | $15/month or $144/year ([pricing](https://www.monologue.to/pricing)) | Mac, iOS | – |
| Superwhisper | Free local; $8.49/month, $84.99/year or $249.99 lifetime | Mac, Windows, iOS, Android | Yes |
| VoiceInk | $25, $39 or $49 one-time | macOS 15+ | Yes |
| Spokenly | Free local and bring-your-own-key; Local+ $39 lifetime ($29 for Black Friday); Pro $12/month | Mac, Windows, Linux, iOS | Yes |
| Voibe | $9.90/month, $99/year or $199 lifetime | Mac, Windows | Optional |
| Free and open source | $0 (Handy, OpenWhispr, Hex and many more; see [the survey](../wispr-flow-alternatives.md)) | All | Yes |
| Tiny one-time apps | Airboard $1 ([HN](https://news.ycombinator.com/item?id=46572727)), Lucid Voice $20 ([HN](https://news.ycombinator.com/item?id=45923353)) | Mac | Yes |

## 4. Where $10 one-time can and cannot win

**Can win:**

- **Price.** $10 is less than one month of Wispr Pro.
- **Offline and no screen capture by default.**
- **Linux.**
- **No word caps.**
- **Lightweight on Windows.** Publish measured RAM and CPU figures.
- **Per-app formatting and command mode that work offline.** Free apps mostly lack these, which is Talk2Me's real edge over $0.

**Cannot win:**

- Wispr's polish and accuracy on hard audio, especially against a small local cleanup model.
- Mobile apps and keyboards.
- Team features: shared dictionaries, admin, SSO.
- Meeting notes.
- Compliance paperwork: SOC 2, BAA, ISO 27001.
- Being an "approved vendor" at large companies.
- Brand and funding ($2B valuation reported).

Also note that $10 does not undercut **free**. Against Handy, OpenWhispr and Spokenly Free, the pitch has to be the AI layer and the
cross-platform polish, not the price.

## 5. Lead claim for general buyers

> **Clean, formatted dictation in any app. $10 once. Works offline on Mac, Windows and Linux.**

Supporting lines, each to be checked against the shipped defaults:

- "Your voice and text are processed on your computer and never sent to us."
- "No subscription, no word limits."
- "Formats for the app you're in: email, chat, code."

Don't use "Wispr-quality", "faster than Wispr" or "uses less memory than Wispr" until you have test data to back them; the FTC
expects claims like these to be substantiated.

---

# Product changes required

These come from the legal section, the complaint themes and a read of the current code.

1. **Private defaults that match the claim.** Today a fresh install keeps the last 5 recordings as WAV files plus transcripts
   (`history_limit = 5`, `PreserveLimit`) and checks for updates automatically (`update_checks_enabled = true`, a GitHub endpoint in
   `tauri.conf.json`). Choose one:
   - make "recordings not saved" and "history off" the defaults, with update checks shown in onboarding; or
   - drop "nothing leaves your computer" and say "your voice and text never leave your computer".
2. **A visible cloud indicator.** AI cleanup is off by default, but when it is on, the default provider id is `openai`, and prompts
   include the app name, window title and, in command mode, the selected text. Show a persistent "Cloud AI on: text goes to <provider>"
   badge. Make the local model the onboarding default. Add a per-app "never send to cloud" list.
3. **A "What leaves your computer" page.** List the update check and model downloads, show how to verify with a firewall, and offer an
   offline installer with the models bundled for locked-down machines.
4. **Support and logs never carry dictation content.** Exclude transcripts from logs and diagnostics, so the company never receives
   PHI or client data and stays out of BAA and processor territory.
5. **Claims hygiene.** Use the left column of the claims table above. Never "HIPAA compliant/certified", "GDPR compliant",
   "privileged" or "guaranteed".
6. **Close the complaint gaps that free apps leave open:**
   - live partial text while speaking (speed complaints);
   - a custom vocabulary and dictionary, if not already exposed;
   - Wayland-ready Linux builds;
   - published RAM, CPU and latency measurements on Windows.
7. **Only if the professional niche is revisited:** a separate edition at $99–$199 one-time, with a medical or legal vocabulary pack,
   a no-history mode locked on, and a one-page data-flow statement a compliance officer can file. Note templates would decide it.

# Top risks

- **Free local apps** (Handy at 40.5k GitHub stars, OpenWhispr, Spokenly Free, Superwhisper Free) and **one-time apps at $1–$49**
  already occupy the "private and cheap" position.
- **Apple Dictation** is free and on-device on Apple silicon, so the privacy story is weakest on the Mac.
- **Wispr can respond** by adding a local mode or cutting prices. It is heavily funded and already sells SOC 2 and BAA tiers.
- **Privacy claims are a liability** if any default (saved audio, update checks, a cloud key) contradicts the headline. The FTC
  cases above show what that costs.
- **Local cleanup quality** may trigger the same accuracy complaints Wispr gets, and with no cloud model to fall back on by default.
- **Evidence gap:** Reddit could not be read, and the search budget ran out before finance/HR and government/defense could be checked.
  Re-check r/therapists, r/medicine, r/LawFirm and r/Lawyertalk by hand before reopening the professional niche.

# Sources

Prices and vendor pages (read 27 Nov 2026 unless noted):

- Freed pricing: https://www.getfreed.ai/pricing
- Heidi pricing: https://www.heidihealth.com/pricing
- Upheal pricing: https://www.upheal.io/pricing
- Mentalyc pricing: https://www.mentalyc.com/pricing
- SimplePractice pricing: https://www.simplepractice.com/pricing/
- Philips SpeechLive pricing: https://www.speechlive.com/us/pricing/
- BigHand pricing (quote only): https://bighand.com/en-gb/get-pricing
- Dragon Legal Anywhere: https://dragon.nuance.com/dragon-legal-anywhere
- Dragon Professional (no price shown): https://dragon.nuance.com/dragon-professional
- Dragon desktop retail prices (search excerpts; unverified): https://www.cdw.com/product/dragon-professional-v.-16-license-1-user/7771854,
  https://www.staples.com/avanquest-dragon-legal-v16-for-1-user-windows-download-sn-dl09a-g00-16-0/product_24581656,
  https://shopsavvy.com/products/dragon-professional-16
- Dragon Legal Anywhere reseller price (unverified): https://startstop.com/dragon-legal-anywhere
- Dragon Medical One reseller prices (Voibe, competitor): https://www.getvoibe.com/resources/dragon-medical-one-cost/
- Dragon Copilot price change: https://www.schneider.im/microsoft-dragon-copilot-price-decrease-licensing-changes/
- Dragon Copilot reported prices (unverified): https://www.myabt.com/blog/dragon-copilot-physician-practices-deployment-guide
- Abridge estimates (unverified): https://sacra.com/research/abridge, https://www.veroscribe.com/blog/abridge-review-2026
- TheraPro (unverified): https://gravity.fast/blog/ai-agents-for-therapists/
- Voibe pricing: https://www.getvoibe.com/pricing
- StarWhisper: https://starwhisper.ai/landing/dragon-medical-alternative-pro.html
- Weesper Neon Flow: https://weesperneonflow.ai/en/blog/2025-10-17-voice-dictation-for-lawyers-legal-professionals-guide/
- HyperWhisper: https://www.hyperwhisper.com/en/blog/medical-dictation-software-mac
- Wispr Flow: https://wisprflow.ai/pricing, https://wisprflow.ai/privacy, https://wisprflow.ai/privacy-policy,
  https://wisprflow.ai/data-controls, https://docs.wisprflow.ai/articles/4678293671-feature-context-awareness,
  https://docs.wisprflow.ai/articles/4760791189
- Wispr free-limit change: https://pricingsaas.com/news/article/wispr-flow-drops-numeric-free-plan-limits-makes-pro-meetings-unlimited
- Wispr on Wikipedia (funding, platforms, How-To Geek quote): https://en.wikipedia.org/wiki/Wispr_Flow
- Wispr App Store listing: https://apps.apple.com/app/id6497229487
- Wispr Product Hunt reviews: https://www.producthunt.com/products/wisprflow/reviews
- Wispr Trustpilot (profile removed): https://www.trustpilot.com/review/wisprflow.ai
- Wispr log analysis: https://wensenwu.com/thoughts/wispr-flow-investigation
- Screenshot-controversy retellings (competitors): https://embertype.com/blog/the-day-wispr-flow-banned-a-user/,
  https://modelpiper.com/blog/wispr-flow-privacy-incident
- Superwhisper plans: https://superwhisper.com/docs/billing/plans.md
- VoiceInk: https://tryvoiceink.com/pricing
- Willow: https://willowvoice.com/pricing
- Aqua: https://aquavoice.com/pricing
- Spokenly: https://spokenly.app/pricing
- Monologue: https://www.monologue.to/pricing

Legal and guidance:

- 45 CFR 160.103 (business associate): https://www.law.cornell.edu/cfr/text/45/160.103
- 45 CFR 164.308 (risk analysis): https://www.law.cornell.edu/cfr/text/45/164.308
- HHS FAQ 256, software vendors (search excerpt): https://www.hhs.gov/hipaa/for-professionals/faq/256/is-software-vendor-business-associate/index.html
- HHS FAQ on certification (search excerpt): https://www.hhs.gov/hipaa/for-professionals/faq/are-we-required-to-certify-our-organizations-compliance-with-the-standards/index.html
- EDPB Guidelines 07/2020: https://www.edpb.europa.eu/system/files/documents/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf
- OpenAI BAA: https://help.openai.com/en/articles/8660679-how-can-i-get-a-business-associate-agreement-baa-with-openai
- ABA Formal Opinion 512 summary: https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-october/aba-ethics-opinion-generative-ai-offers-useful-framework/
- Heppner: https://www.proskauer.com/alert/sdny-addresses-privilege-and-work-product-implications-of-using-unsecured-public-AI-tools,
  https://www.lawfaremedia.org/article/ai-and-privilege-after-united-states-v.-heppner
- FTC on AI privacy commitments: https://www.ftc.gov/policy/advocacy-research/tech-at-ftc/2024/01/ai-companies-uphold-your-privacy-confidentiality-commitments
- FTC and Zoom: https://www.federalregister.gov/documents/2020/11/13/2020-25130/zoom-video-communications-inc-analysis-to-aid-public-comment
- FTC and BetterHelp: https://ftc.gov/news-events/news/press-releases/2023/03/ftc-ban-betterhelp-revealing-consumers-data-including-sensitive-mental-health-information-facebook
- Freedom of the Press Foundation: https://freedom.press/digisec/blog/advice-column-should-i-be-concerned-about-ai-transcription-tools/
- Apple dictation privacy: https://support.apple.com/en-am/guide/mac-help/mh40584/mac
- Windows speech privacy: https://support.microsoft.com/en-us/windows/privacy/speech-voice-activation-inking-typing-and-privacy

Demand and statistics:

- NPR, therapists and AI notes (26 May 2026): https://www.kpcw.org/npr-news/2026-05-26/therapists-are-using-ai-to-take-notes-is-it-a-useful-tool-or-a-breach-of-trust
- APA 2025 survey: https://www.apa.org/news/press/releases/2025/12/psychologists-ai-use-concerns
- AMA 2026 survey: https://www.ama-assn.org/system/files/physician-ai-sentiment-report.pdf?stream=top
- ABA TechReport summary: https://lawnext.com/2025/03/aba-tech-survey-finds-growing-adoption-of-ai-in-legal-practice-with-efficiency-gains-as-primary-driver.html
- Reddit threads quoted by Twofold (vendor): https://www.trytwofold.com/blog/reddit-therapist-scribe-review
- AP on Whisper hallucinations: https://abcnews.go.com/US/wireStory/researchers-ai-powered-transcription-tool-hospitals-invents-things-115170291
- Corti medical-term WER (vendor): https://venturebeat.com/ai/cortis-new-symphony-for-speech-to-text-model-beats-openai-at-medical-terminology-accuracy-highlighting-the-value-of-specialized-ai/
- Clinical entity errors: https://arxiv.org/html/2406.12387v1
- Otter.ai privacy suit (Aug 2025): https://www.npr.org/2025/08/15/g-s1-83087/otter-ai-transcription-class-action-lawsuit
- Hacker News items: linked inline above, read through https://hn.algolia.com/api
