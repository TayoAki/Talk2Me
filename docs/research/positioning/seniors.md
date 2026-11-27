# Niche test: older adults (65+) and the adult children who set up their tech

Research date: 27 November 2026. This is a demand-first test of one positioning idea for Talk2Me, the
$10 one-time desktop dictation app. The question was: should Talk2Me target people aged 65 and over,
and the family members who choose and install their software?

Evidence is weighted in this order, strongest first: people already paying, then people asking for a
recommendation they intend to act on, then community discussion, then general statistics. Weak
evidence is never allowed to outweigh strong evidence. Square-bracket numbers such as [12] point to
the source list at the end.

## Verdict: RESEARCH SLOT (do not make it the launch audience at $10)

The need is real and large. The evidence that people pay for desktop dictation is thin and old. At
$10 the support cost this audience brings would wipe out the margin. Park the niche and test it
later as a separate, higher-priced "set it up for Mum and Dad" offer. Do not use it as Talk2Me's
main positioning at $10.

The deciding reasons:

1. **The need is real.** About 70% of US households headed by someone 65+ have a desktop or laptop
   [4]. In the UK, 67% of over-65s who go online use one [6]. In the EU the figure is 47% of people
   aged 65 to 74 [7]. Nearly half (47.3%) of Americans 65+ have diagnosed arthritis [9]. Essential
   tremor affects about 5.8% of over-65s [11], and 1.1 million Americans have Parkinson's [12].
2. **Recent evidence of people paying is weak.** I collected 24 posts where an older person, or
   their family, wants to talk instead of type. Only 3 are from the last 12 months, and only one of
   those is a 65+ person who needs dictation on a computer. In that one, the son set up the free
   Windows dictation [32]. The only purchases mentioned are of Dragon, a $699 Windows product.
   Its maker stopped selling the consumer edition in February 2023 [16] and the mobile app in
   July 2026 [17].
3. **At $10 the numbers don't work.** If 40% of buyers need about 25 minutes of help, that is 10
   minutes per customer. At $40 an hour, gross margin falls to about 27%. Margin drops below 50% at
   6.6 support minutes per customer (worked through in [Support burden](#support-burden-and-the-10-arithmetic)).
4. **The free tools are getting better on new computers.** Windows "fluid dictation" removes filler
   words on Copilot+ PCs [20]. macOS 27 adds on-device punctuation and spelling fixes on M3 and
   later Macs [18]. Microsoft also promotes Win+H voice typing to seniors directly [21]. Talk2Me's
   real advantage is on the older computers that seniors tend to own.
5. **Trust and installation work against a $10 download from an unknown seller.** Talk2Me on macOS
   needs two permissions switched on in System Settings, one of them Accessibility. Apple warns:
   "grant access only to apps that you know and trust" [22]. The FBI tells older adults: "Do not
   download software you are unfamiliar with" [24]. In 2025, people 60+ reported $1.04 billion in
   losses to tech-support scams alone [23].
6. **The search-content channel is already crowded.** At least six dictation vendors published
   "dictation for seniors" or "dictation for arthritis" pages between August and November 2026
   (Voibe, LumeVoice, Voicy, Blip AI, Genie 007, Willow). The free OpenWhispr app has one too
   [37]–[43]. Vendors are clearly chasing this audience. I found no evidence that the audience is
   buying.

**Price this audience would support:** around **$39 to $59 one-time, with a remote setup session
included**. Comparable prices: senior-focused dictation apps charge $79.99/year to $260 lifetime
[38][39]. Voibe charges $199 lifetime [37]. Tech help for seniors costs $30 an hour [29], £49 a
year [30], or a reported $228 a year [31]. At $49 with a 30-minute setup call for every buyer, gross
margin is about 50% (see the arithmetic below).

## How the research was done, and its limits

- I fetched government and survey data from the live pages or data APIs: US Census ACS, the
  Eurostat API, Ofcom (through Age UK's briefing), AARP, Pew, CDC MMWR and the FBI IC3 report PDF.
- For posts, I used web search across caregiver, retiree, Parkinson's, arthritis and Mac forums. I
  also used the Hacker News comment search API, for every comment since 27 November 2025 that
  mentions dictation together with a parent or an older person.
- I read prices on the live vendor pages wherever the page loaded. Prices I could only see through
  search results or third-party articles are marked **unverified**.
- **Big gap: I could not search Reddit.** The search tool refuses reddit.com, and Reddit's own API
  blocked this environment. So I have no posts or member counts from r/AgingParents, r/eldercare,
  r/Parkinsons and similar subreddits. AgingCare, Mayo Clinic Connect, HealthUnlocked, AARP,
  Capterra and Early-Retirement.org pages also refused direct fetching. Quotes from those sites come
  from search-result excerpts and are labelled that way. A person with a normal browser should spend
  an hour on Reddit before this niche is re-scored. That is the single cheapest way to strengthen or
  weaken this verdict.
- The web-search budget ran out near the end of the session. The last items were checked by
  fetching known pages directly.
- I left out several 2026 forum replies from one account ("hen_bruce556") on the Parkinson's UK
  forum. They look like search-engine spam, not real users.

## 1. Who they are and how many

### Computer use among older adults

| Region | Measure | Figure | Year | Source |
| --- | --- | --- | --- | --- |
| US | Households with a householder 65+ that own a desktop or laptop | **69.8%** of 34.28 million households (about 23.9 million) | 2021 ACS | [4] |
| US | Adults 65+ who own a smartphone | 79% | 2026 | [3] |
| US | Adults 50+ who own a laptop | 70%. Daily desktop use is down to 58% of owners (89% in 2016) | Fielded Sep–Oct 2025, n=3,838 adults of all ages | [1][2] |
| US | Adults 50+ who plan to buy a computer in the next year | 23% | Fielded Sep–Oct 2025 | [2] |
| UK | Internet users 65+ who use a desktop or laptop to go online | **67%** (12% use only a computer) | End of 2024 | [6] |
| UK | People 65+ online at least monthly | 81%, about 10.5 million | 2022–23 | [6] |
| EU-27 | People aged 65–74 who used a desktop or laptop to go online | **46.9%** (5.8% computer only, 41.1% computer plus phone or tablet) | 2025 | [7] |
| EU-27 | People aged 65–74 who used the internet in the last 3 months | 79.0% (all ages: 93.8%) | 2025 | [7] |

Rough total: about 24 million US households, about 7 million UK internet users and about 24 million
EU 65–74-year-olds use a desktop or laptop. That makes roughly 55 million people or households. The
units are mixed, and Eurostat's core survey stops at age 74.

### Conditions that make typing hard

| Condition | Figure | Source |
| --- | --- | --- |
| Diagnosed arthritis, US adults 65+ | **47.3%** (about 25.7 million), 2019–2021 | [9] |
| Symptomatic hand osteoarthritis, aged 71–100 | 26.2% of women, 13.4% of men (Framingham, 1992–93 data). Affected people had 3.4 times the odds of difficulty writing or handling small objects | [10] (secondary) |
| Essential tremor, aged 65+ | **5.79%** pooled worldwide prevalence (Louis & McCreary 2021) | [11] |
| Parkinson's disease, US | **1,112,643 people**; nearly 90,000 diagnosed each year | [12] |
| Vision impairment | About 60% of Americans with vision impairment or blindness are 65+, at least 8 million people (unverified: search excerpt of a JAMA Ophthalmology study) | [13] |
| Any limiting health problem or disability, US 65+ | 28% | [14] |

Rough estimate, not a measurement: take 61.2 million Americans aged 65+ [5]. Assume about 70% use a
computer (the household rate used as a stand-in for people). Assume 15–25% have a hand condition
that makes typing hard. That gives **about 6 to 11 million** older Americans who might benefit. This
counts need, not demand.

### What they do on computers

- UK regular internet users 65+, at least monthly: email 87%, browsing 91%, social media 65%,
  online banking 63%, online shopping 54% [6].
- US adults 50+: 69% use apps to stream films; 30% used generative AI in 2025 [2].
- Writing memoirs is a real job people want done. Families pay Storyworth $69–$199 for a parent's
  life-story book, which can be recorded by phone, including a landline (pricing unverified) [35][36].
  AgingCare has a thread titled "Mom wants to write her life story. Anyone have any advice on speech
  to text or dictation options?" [P13]. In the strongest recent post, an 84-year-old is dictating
  his autobiography [P1].

## 2. Purchase intent: what older people and their families ask for

Posts are marked **recent** if dated within the 12 months to 27 November 2026. "Snippet" means the
quote comes from a search-result excerpt because the page itself would not load.

| # | Date | Where | Who | Device | Their words (or a summary) | Outcome / paid? |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | **2026-10-08 (recent)** | [Hacker News](https://news.ycombinator.com/item?id=50008908) | Son of an 84-year-old stroke survivor | Windows PC | "the challenge is understanding my 84 year old Croatian father with a sagging mouth after a stroke, when he's trying to write his autobiography. I just setup Windows speech to text for him last week and it's great to see how he can write an entire page in 10 minutes, it would take him days using the keyboard. But every single sound he makes with his mouth ends up on the page too." | Uses the free Windows tool. A reply says he "needs a dictation model" that drops "umms and ahhs" ([reply](https://news.ycombinator.com/item?id=50009019)) |
| P2 | 2026-09-09 (recent) | [Hacker News](https://news.ycombinator.com/item?id=49633208) | Son of a father with hearing aids | Phone | Father hands his phone "in dictation mode to the receptionist" so he can read what they say | Phone, and the reverse use (reading others' speech) |
| P3 | 2026-09-13 (recent) | [Hacker News](https://news.ycombinator.com/item?id=49678831) | Stroke survivor, age not stated | Computer and phone | Poor fine motor control. "Voice to text has been very helpful" | Not counted as 65+ |
| P4 | 2024-10-15 | [Gransnet](https://www.gransnet.com/forums/ask_a_gran/1341482-How-do-you-type-on-your-phone) | Grandmothers (UK 50+ forum) | Phone | "My painful arthritic hands make it difficult to type on a phone." Another: "I narrate my texts and emails, much easier, no typing necessary." | Free phone dictation. Two members say they still type well on a laptop |
| P5 | about mid-2024 (page would not load; age of thread from search) | [Apple Community](https://discussions.apple.com/thread/255677499) | Helper of an older man with arthritis | Mac | Asked about improvements to dictation for an older man with arthritis who "relies heavily on voice dictation" (snippet) | Unknown |
| P6 | 2023-11-23 | [Mumsnet Elderly Parents](https://www.mumsnet.com/talk/elderly_parents/4949263-voice-recorder-that-prints-for-df-who-can-no-longer-write) | Daughter of a 90-year-old with Parkinson's | PC upstairs | "Dad has significant hand tremors caused by Parkinson's and can no longer write so that it's legible." | He refused a smartphone or iPad and ended up using Alexa for lists |
| P7 | 2023-11-07 | [Parkinson's UK forum](https://forum.parkinsons.org.uk/t/illegible-handwriting-keyboard-skills-dragon-dictation/38250) | Person with Parkinson's | Windows PC | "I have become very slow at using a keyboard". Windows dictation "requires endless very slow editing work" | **Considering Dragon at £680** |
| P8 | 2023-05-09 | [Parkinson's UK forum](https://forum.parkinsons.org.uk/t/accurate-voice-typing/27052) | Person diagnosed 9 months earlier | Windows / Outlook | Outlook dictation is weak. Dragon Home was withdrawn and Dragon Professional costs £680. Asks whether Nuance has given up on accessibility users (summary) | **Looking for a paid alternative** |
| P9 | 2022-10-27 | [Parkinson's UK forum](https://forum.parkinsons.org.uk/t/speech-to-text-software/34148) | Family member of a working person | Windows | "His fingers don't move at the same speed as his brain and the tremor often means he hits a key twice." | Told to use the dictation in Word, or apply for the government's Access to Work funding. Probably working age |
| P10 | 2022-01-25 | [MacRumors](https://forums.macrumors.com/threads/86-year-old-dad-remote-connect-to-his-macbook-air.2332426/) | 60-year-old son of an 86-year-old | MacBook Air | Dad "still uses his MacBook Air daily". Helping him "over FaceTime is tough!" | About support, not dictation |
| P11 | 2021-03-09 | [Parkinson's UK forum](https://forum.parkinsons.org.uk/t/accurate-voice-typing/27052) | Person with Parkinson's | Windows 10 | Typing speed and accuracy down about 50%. Wants a Windows option that works outside the browser and calls Windows Speech Recognition poor (summary) | Looked at Dragon v16 |
| P12 | 2020-11-16 | [Parkinson's UK forum](https://forum.parkinsons.org.uk/t/keeping-in-touch-with-family-and-friends-via-social-media-voice-recognition-vr-software/25776) | Family member | PC, email | Wants to help him keep in touch "via email ... now that it's become more difficult for him to use the keyboard" | Told to use the free Windows tool |
| P13 | about 2020 (from search) | [AgingCare](https://www.agingcare.com/questions/mom-wants-to-write-her-life-story-anyone-have-any-advice-on-speech-to-text-or-dictation-options-454076.htm) | Adult child | Not stated | Title: "Mom wants to write her life story. Anyone have any advice on speech to text or dictation options?" | Replies suggest Dragon, or a student to record her stories |
| P14 | date not visible | [AgingCare](https://www.agingcare.com/questions/amp/187250) | Child of a 95-year-old | Computer | "Her arthritis makes it hard to manage the mouse properly ... It can take her hours to write one email." (snippet) | Unknown |
| P15 | date not visible | [AgingCare](https://www.agingcare.com/questions/difficult-request-from-my-mother-she-has-asked-for-a-typewriter-any-thoughts-473172.htm) | Adult child | Typewriter or computer | Mother asked for a typewriter. Replies: "Get her a computer with a real keyboard" (snippet) | Unknown |
| P16 | date not visible | [Mayo Clinic Connect](https://connect.mayoclinic.org/discussion/struggling-to-type-your-questions-comments/) | Members with finger tremors | Windows, Google Docs | Tried free speech-to-text. The main cost is time spent proofreading and fixing punctuation (summary) | Free tools |
| P17 | 2024 or earlier | [HealthUnlocked](https://healthunlocked.com/cure-parkinsons/posts/152290475/mouses-or-touchpads-for-essential-tremors-laptops-or-worktops-not-realistic) | Person with essential tremor | Mac | Uses macOS Voice Control; it "takes some getting used to but is doable" (snippet) | Free |
| P18 | 2019-08-18 | [Parkinson's News Today forum](https://parkinsonsnewstoday.com/forums/forums/topic/do-you-use-speech-recognition-software/) | Person with Parkinson's | PC | "My typing is getting more difficult and my handwriting is really bad." | **Replies conclude "dragon wins"** |
| P19 | 2018-01-14 | [Slashdot](https://ask.slashdot.org/story/18/01/14/0157235/ask-slashdot-is-there-a-useful-voice-activated-pc) | Child of a parent with Parkinson's | PC | Parent found Siri "entirely unusable due to the tremor in his voice" (snippet) | Unknown |
| P20 | about 2014 | [Ask MetaFilter](https://ask.metafilter.com/265510/writing-with-the-shakes) | Helper of a nearly 70-year-old | Windows 7 | Wants to type emails. Asks whether Dragon will "still require a ton of training?" (snippet) | Dragon suggested |
| P21 | 2011 | [Ask MetaFilter](https://ask.metafilter.com/197246/Whats-an-easytouse-dictation-program-for-Mac) | Child of a parent with Parkinson's | Mac | Easy dictation for Mac. Answer: Dragon "is the best product out there" but has a learning curve (snippet) | Dragon |
| P22 | date not visible | [Capterra review of Dragon](https://www.capterra.com/p/251641/Dragon-Professional-Individual/reviews/?page=3) | Bought for their father | Windows PC | Father had "growing difficulty sitting at his computer and typing accurately" (snippet) | **Paid for Dragon** |
| P23 | date not visible | [WebMD rheumatoid arthritis forum](https://forums.webmd.com/3/rheumatoid-arthritis-exchange/forum/2290/6) | Person with RA, age unknown | PC | "between three trigger fingers and carpal tunnel, it's really painful to type" (snippet) | **Paid for Dragon and a headset** |
| P24 | date not visible | [Early-Retirement.org](https://www.early-retirement.org/threads/looking-for-dictation-software.122976/) | Retiree | Unknown | Thread title "Looking for dictation software". The page would not load | Unknown |

**Counts.**

- 24 posts in total.
- 3 are from the last 12 months. Only one of those (P1) is a 65+ person needing dictation on a
  computer.
- **Desktop or laptop: 19. Phone: 2 (P2, P4). Both or unknown: 3.**
- Actually paid: 2, both for Dragon, dates unknown (P22, P23). One more chose Dragon in 2019 (P18).
  Two were weighing a paid tool in 2023 (P7, P8).
- The usual advice in the replies is "use the free one built into Windows or Mac".

**What the posts say, in their own words.**

- Typing is slow and painful: "very slow at using a keyboard", "hours to write one email", "hits a
  key twice".
- The free tools leave too much cleaning up: "every single sound he makes with his mouth ends up on
  the page too", "endless very slow editing work", and trouble with spoken punctuation.
- Families do the setup ("I just setup Windows speech to text for him last week") and the support
  ("over FaceTime is tough").
- Some parents refuse new devices. The 90-year-old would not use a phone or tablet but had a PC.
  That is a point in favour of a desktop app.

**How this compares with the method's bar.** The bar is 20 or more recent purchase-intent posts
with a consistent buyer, pain and budget. This niche has a consistent buyer and pain but no budget.
The posts are mostly 2019–2023, and nearly every one ends with the free tool or Dragon. This
criterion fails. The Reddit gap may hide more posts.

## 3. What they use and pay today

### Dragon (Nuance, now Microsoft)

| Product | Status and price | Source |
| --- | --- | --- |
| Dragon Home 15 (consumer, Windows) | "will no longer be available for purchase after February 27, 2023". No successor | [16] (live Nuance advisory) |
| Dragon Professional 16 (Windows, one-time licence) | Still sold. Nuance's product page shows **no price**, only a "Contact us" link, and supports Windows only ("optimized for Windows 11"). Retail: **$812.99 at Quill** (live); $699 at Staples (snippet) | [15][45][46] |
| Dragon Anywhere (phone app) | "As of July 1, 2026, Dragon Anywhere Mobile is no longer available for sale." | [17] (live App Store page) |
| Dragon for Mac | Discontinued in 2018 (secondary sources) | [44][46] |
| Nuance's old online store | nuance.com/dragon/buy-dragon now redirects to Microsoft's healthcare-only Dragon pages | [15] |

People who needed accurate dictation once paid hundreds of dollars for Dragon, and forum posters
with Parkinson's still name it (P7, P8, P18). But the vendor has left the consumer market. That
suggests the consumer segment was not worth serving at Dragon's cost, though the evidence does not
prove why.

### Free tools built into the computer, and their known limits

| Tool | What it does | Limits for older users | Source |
| --- | --- | --- | --- |
| Mac Dictation | Start with the Microphone key or a shortcut. Adds commas and full stops automatically. "new line" and "new paragraph" commands. Processed on the device. macOS 27 improves spelling and punctuation on M3 or later Macs with 12 GB or more of memory | "Dictation stops automatically when no speech is detected for 30 seconds". Standard Dictation "isn't available" while Voice Control is on. The best cleanup needs new hardware | [18] |
| Mac Voice Control | Full computer control by voice | Turns off normal Dictation; has to be learned | [18][P17] |
| Windows voice typing (Win+H) | Automatic punctuation; "delete that", "new line" and "press enter" commands. "Fluid dictation" removes filler words, on device | **Needs an internet connection** (Azure). Fluid dictation is **Copilot+ PCs only, English only**. Windows 10 commands are US English only | [20] |
| Windows Voice Access | Works offline. Dictation plus commands; custom vocabulary | Windows 11 22H2 and later; speech packs must be downloaded; has its own command system to learn | [19] |
| Google Docs voice typing | Works in Chrome, Edge and Safari. Spoken punctuation | Only inside Google Docs and Slides. Voice commands only in English | [47] |
| Microsoft's advice to seniors | "Seniors can use voice typing to easily convert speech into text" (Win+H), plus larger text and Narrator | This is the free competitor marketing straight to this audience | [21] |

### Other paid dictation and transcription

| Product | Price | Source |
| --- | --- | --- |
| Speechify Premium (includes voice typing) | $29/month or $139/year | [48] (live) |
| Otter.ai Pro (meeting transcription, not typing into apps) | $16.99/month list, $8.33/month billed yearly. A Black Friday discount was showing | [49] (live) |
| Wispr Flow | $12–$15/month (as listed by competitors) | [37][42] |

### Dictation apps now marketing to seniors (all pages dated Aug–Nov 2026)

| Vendor | Senior or arthritis page | Price | Platforms | Source |
| --- | --- | --- | --- | --- |
| Voibe | "Best Dictation Software for Seniors (No Subscription Needed)", updated 12 Oct 2026 | **$199 one-time**, or $9.90/month ($99/year) | Mac, Windows | [37][43] |
| LumeVoice | Seniors page, updated 20 Oct 2026 | $14.99/month or $79.99/year. Half price for accessibility needs ($39.99/year) | Mac, Windows, iOS, Android | [38] |
| Voicy | "7 Best Dictation Software for Seniors in 2026", 10 Nov 2026 | $8.49/month, $82/year, or **$260 lifetime**. 20% disability discount | Computer and phone; offline on computer | [39] |
| Blip AI | Seniors guide, 18 Nov 2026 | $15/month or $12/month yearly. **50% off the first year for people 60+** until 31 Dec 2026 | Mac, Windows, Linux, mobile | [40] |
| Genie 007 | Seniors setup guide, 29 Aug 2026 | £5 or £10 a month | Windows, Mac, mobile, browser | [41] |
| Willow | Seniors list, 15 Sep 2026 | Free plan with unlimited dictation | Mac, Windows, iPhone | [42] |
| OpenWhispr (free, open source) | "Free Dictation App for Arthritis" | $0 for unlimited local use. Pro $80/year | Mac, Windows, Linux | [43b] |

This is a seller-side signal (step 3 of the method). Many sellers are writing for this search
traffic, and none publishes evidence of buyers. Zero competitors would have been a warning. Seven
competitors arriving within three months, all with the same content, mean the search channel will
be expensive to win.

### Senior-focused tech products and help services (what families already pay for)

| Product or service | Price | Verified? | Source |
| --- | --- | --- | --- |
| GrandPad (simplified tablet) | Device $299 (Consumer Cellular), $349 (GrandPad), $399.99 (Amazon). Service $40/month, $38 with AARP | Secondary article dated 4 Dec 2025 | [25] |
| Papa (helpers on demand, includes "Tech help") | **$30/hour** after the first free hour; 1-hour minimum | Live | [29] |
| Which? Tech Support (UK) | **£49/year or £4.99/month**, unlimited phone and email help and remote fixes | Live | [30] |
| Candoo Tech (US tech concierge for seniors) | $75 for a single session; $228/year single, $340/year couple. Membership includes one 90-minute session and unlimited quick support | Membership contents live [31]; **prices unverified** (third-party article) [32b] |
| My Best Buy Total (includes 24/7 Geek Squad) | $199.99/year from June 2026 (earlier $179.99) | **Unverified** (secondary) | [33] |
| Senior Planet from AARP | Free classes; hotline 888-713-3495 | Snippet | [34] |
| Storyworth (memoir book, recorded by phone) | $69 / $99 / $199 tiers | **Unverified** (competitor's blog) | [35][36] |

What this shows: families pay **$30–$75 per session, or $50–$230 a year, for someone to help**, and
$40 a month for a simplified device. They pay for help and simplicity, not for software features.
A $10 app with no human help fits none of these price points.

## 4. Fit problems

### Speech recognition and older voices

- **Healthy ageing does not seem to hurt modern speech recognition, but pauses get longer.** In one
  unreviewed analysis of read speech from Common Voice, Whisper large-v3 made 6.53% errors for
  speakers in their twenties and 4.67% for speakers in their seventies. Mid-sentence pauses of
  700 ms or more appeared in 8.0% of the twenties' recordings, against 16.6–19.7% for the sixties
  and seventies and 22.1% for the eighties [52]. A Berkeley student project found Whisper also did
  better for speakers 60+ than for younger ones (21.5% against 31.3% errors) [53].
- **Older systems did worse on older voices.** Error rates for elderly voices were "significantly
  higher than those of adult voices" and rose "gradually as the age of the elderly speakers
  increase" (Supreme Court recordings) [54]. A 2010 follow-up reported 10 points higher in absolute
  terms (search excerpt) [55].
- **Medical conditions do hurt recognition.** Speakers with Parkinson's had a word error rate "27%
  higher ... than ... control speakers" (Spanish, two systems tested) [56]. A 2025 paper found
  Whisper less accurate for older adults with dementia (search excerpt; I could not open the paper)
  [57].
- **Pauses can make Whisper invent text.** About 1% of Whisper transcriptions contained "entire
  hallucinated phrases or sentences", and "38% of hallucinations include explicit harms". These
  "disproportionately occur for individuals who speak with longer shares of non-vocal durations"
  [58]. Long pauses are common among older speakers [52]. So trimming silence matters more for this
  audience than for most. Talk2Me already has a voice-activity detector
  (`app/src-tauri/src/audio_toolkit/vad/`); long pauses should be tested specifically.
- **Time limits on silence.** Mac Dictation stops after 30 seconds without speech [18]. Someone who
  pauses to think has to start it again.

### Subscriptions or one-time purchases

- In the EU in 2025, only **2.6%** of 65–74-year-olds had a paid subscription to an app outside
  health and fitness, against 6.6% of all ages [7].
- **5.1%** of 65–74-year-olds bought downloadable software online in the last 3 months, against
  12.4% of all ages [7].
- AARP's 2026 report lists cost, installation and support, and ease of use among older adults' main
  barriers. The share "scrutinizing a new option's value" rose from 12% to 20% [2].
- I found no survey that directly asks older adults whether they prefer one-time or subscription
  pricing. Senior-facing vendors offer both: Voibe sells $199 lifetime, LumeVoice and Blip sell
  subscriptions [37][38][40]. **Unverified** whether older buyers prefer one-time. The one-time $10
  model at least avoids the "forgotten subscription" fear.

### Installation and permission hurdles

- Talk2Me's macOS onboarding says "Two permissions, then you're set": Microphone, and Accessibility
  ("so Talk2Me can type the text where your cursor is"). The user is told to "Turn on Talk2Me in
  System Settings, then come back here". There is a fallback: "Shortcut not responding after this?
  Relaunch Talk2Me" (`app/src/i18n/locales/en/translation.json`). Onboarding also asks the user
  to "Download models", and the offline AI model is a separate download.
- Apple's own page for that permission: "Be cautious and grant access only to apps that you know and
  trust." It also says this access covers contacts, calendar and other information [22].
- 73% of Americans 65+ say "When I get a new electronic device, I usually need someone else to set
  it up or show me how to use it" describes them very or somewhat well. Only 26% of internet users
  65+ feel very confident online (2015–2017 data) [14].
- Built-in dictation needs nothing installed. That is its biggest advantage over any download.

### Support burden and the $10 arithmetic

No published figure exists for "support minutes per older customer for a desktop app". The rates
below are assumptions. The fees are real and come from live pages.

**Net revenue from a $10 sale:**

| Payment route | Fee | Net |
| --- | --- | --- |
| Stripe, US card | 2.9% + $0.30 [26] | **$9.41** |
| Stripe, international card with currency conversion | 2.9% + 1.5% + 1% + $0.30 [26] | $9.16 |
| Paddle or Lemon Squeezy (they handle sales tax and VAT) | 5% + $0.50 [27][28] (Paddle quotes custom pricing under $10) | $9.00 |

Each chargeback also costs $15, which Stripe does not return, and the original fees are not
refunded either [26].

**Support cost per customer** (founder time at $40 an hour, which is $0.667 a minute; Stripe US net
$9.41):

| Scenario | Share who contact support | Minutes each | Expected minutes per customer | Cost | Gross margin |
| --- | --- | --- | --- | --- | --- |
| Tech workers (comparison) | 5% | 10 | 0.5 | $0.33 | **91%** |
| Seniors, light | 25% | 15 | 3.75 | $2.50 | **69%** |
| Seniors, typical (my central guess: permissions walkthrough, mic check, model download) | 40% | 25 | 10 | $6.67 | **27%** |
| Seniors, heavy (phone help, repeat contacts) | 60% | 40 | 24 | $16.00 | **−66%** |

How each margin is worked out, using the typical row: ($9.41 − $6.67) / $10 = 27%.

- **Margin drops below 50% at 6.6 support minutes per customer**: ($9.41 − $5.00) / $0.667.
- The sale loses money at 14.1 minutes per customer.
- Outsourcing doesn't fix it. A phone contact costs about $18.35 on average, with a 10.8-minute
  handle time (MetricNet 2023 benchmark [50]). At a 40% contact rate that is $7.34 per customer,
  which leaves a 21% margin.
- One 30-minute phone call uses up the net revenue of about two sales.
- This audience prefers phone help. "More than 63%" of people born before 1960 rank phone support
  first (Dimension Data, quoted in a search excerpt; **unverified**) [51].

**The same arithmetic at $49, with a 30-minute remote setup for every buyer.** Stripe fee $1.72,
net $47.28. Setup 30 minutes plus 20% × 20 minutes of later help = 34 minutes, costing $22.67.
Gross margin = ($47.28 − $22.67) / $49 = **50%**. At $59 it rises to 58%.

### Scams and trust

- In 2025, Americans 60+ filed **201,266 complaints** with the FBI and reported **$7.748 billion** in
  losses. Average loss: $38,500 [23].
- **Tech or customer support scams: 21,333 complaints and $1,040,730,043 in losses from people 60+**
  in 2025 [23]. Many of these scams start with a stranger getting the victim to install software
  and grant it access.
- FBI advice: "Do not download software you are unfamiliar with." "Do not download software from
  unofficial websites." "Do not grant remote access to your computer to unknown persons or
  entities." [24]
- Families are taught exactly this rule. A cheap download from an unknown developer that asks for
  Accessibility control matches the pattern. To get past it you need a known brand, a recommendation
  from someone trusted, or a family member who installs it for them.

### Do they buy software online at all?

- EU 65–74 in 2025: **44.4%** bought anything online in the last 12 months (all ages 73.6%). **5.1%**
  bought downloadable software in the last 3 months (all ages 12.4%) [7].
- UK internet users 65+: 54% shop online at least monthly [6].
- US adults 50+: 71% made at least one tech purchase in 2025, averaging $756. The top items are
  phones, accessories, earbuds and TVs, not software [2].
- So they shop online, but rarely for software. When software is bought for a parent, the adult
  child usually buys it (P22).

## 5. Watering holes and channels

| Place | Who is there | Size (where known) | How a small seller could reach them | Realistic for a solo founder? |
| --- | --- | --- | --- | --- |
| r/AgingParents, r/eldercare, r/Parkinsons, r/rheumatoid, r/Arthritis, r/EssentialTremor, r/seniors, r/accessibility | Adult children; people with each condition | **Unverified**: Reddit was not reachable. A 2020 study counted r/rheumatoid at about 4,200–6,000 members [59] | Answer questions helpfully; no ads in posts. Most subreddits ban self-promotion | Yes, but slow, and replies must be useful first |
| AgingCare.com forums | US family caregivers | Unverified | Answer questions; the site sells advertising | Yes for answers. Ads unknown |
| Gransnet (UK 50+) and Mumsnet "Elderly parents" | UK grandparents and their children | Gransnet calls itself the "busiest social networking site for the over 50s" (unverified; launched 2011) [60] | Forum posts; Mumsnet and Gransnet sell sponsored posts (price unverified) | Partly |
| Parkinson's UK forum, Parkinson's News Today forums, HealthUnlocked (Cure Parkinson's, NRAS), Mayo Clinic Connect, Versus Arthritis community | People with the conditions | Unverified | Helpful answers; charity partnerships | Yes for answers. Partnerships are slow |
| Hacker News, MacRumors, other tech forums | **Tech-savvy adult children** who set up their parents' computers (P1, P10) | HN: large; P1's thread had 8 replies | Show HN; comments in dictation threads | **Most realistic**: this is the existing Talk2Me audience, reached for a new reason |
| Senior Planet from AARP | Learners 60+ | "Over 60 free online classes each week" (snippet) [34] | Offer a free class or guide on voice typing; no product pitch | Possible, slow |
| Public libraries | Older adults learning tech | **70.5%** of US public libraries offer digital literacy or tech help for older adults (PLA survey released June 2026) [61] | Free workshop kit: "Talk instead of type" | Possible locally; slow to scale |
| Occupational therapists | Prescribe adaptive tools for arthritis, tremor, stroke | **160,000** US jobs (2024) [62] | Free clinician licences; one-page handout | Good fit, slow; needs trust |
| AbilityNet (UK charity) | Disabled and older computer users | Publishes arthritis and computing factsheets (Jan 2025) [63] | Get listed in factsheets and volunteer guides | Possible |
| Tech help services: Candoo, Papa, Which? Tech Support, Geek Squad | Older customers who already pay for help | See section 3 | Partner or affiliate deal; they install it for the customer | Interesting: they solve the support cost. One deal at a time |
| YouTube "tech for seniors" channels | Older learners | I found only small channels (hundreds of subscribers). Larger counts unverified [64] | Sponsor a video | Cheap, but small reach |
| Newsletters: Handshake (Parkinson's), The Senior Techie (Substack) | Parkinson's community; senior-tech readers | Unverified | Guest post or sponsorship | Possible |

For a solo founder, the realistic route is **adult children in places Talk2Me can already reach**
(tech forums), plus a few condition communities where useful answers are welcome. The
institutional channels (OTs, libraries, AARP) are credible but take months to open up.

## 6. What the product would need

"Built-in" here means free Mac Dictation, Windows voice typing or Voice Access. "Talk2Me today" is
from the repository as of this date.

| Change | Why this audience needs it | Do the free built-ins already do it? | Talk2Me today |
| --- | --- | --- | --- |
| No key-holding: tap to start, tap to stop | Arthritis and tremor make holding keys hard | **Yes.** Mac Dictation toggles; Win+H toggles; Voice Access listens all the time | **Has Toggle mode** ("Tap the shortcut to start recording, tap again to stop") |
| Tolerant of slow speech and long pauses: no silence cut-off, no invented text | Older speakers pause about twice as often [52]; Whisper hallucinates in pauses [58] | **No.** Mac stops after 30 s of silence [18] | Has a voice-activity detector. Needs testing with 5–30 s pauses |
| Removes "um", false starts, mouth noises, and fixes punctuation | The top complaint in P1, P7 and P16 | **Partly.** Windows fluid dictation does this only on Copilot+ PCs, in English [20]. macOS 27 does punctuation on M3 or later [18] | **Yes, offline, on any hardware.** But it sits in the paid tier; plain dictation stays free after the trial |
| Large, clear interface: big "listening" indicator, high contrast, large text | Low vision; anxiety about whether it's working | Partly (system-wide text size) [21] | No dedicated large mode |
| Reads text back aloud before sending | Vision loss; checking for errors without squinting | Separate tools only (Mac Spoken Content, Windows Narrator [21]). Not tied to dictation | No |
| Simple spoken commands: "new line", "delete that", "send" | Fewer trips to the keyboard | **Mostly.** Windows: "delete that", "new line", "press enter" [20]. Mac: "new line", "new paragraph" [18]. "Send" needs Mac Voice Control, which turns Dictation off | Command mode edits selected text. No "send" command |
| One-step setup a family member can do remotely: speech model in the installer, illustrated permission steps, settings shared from the helper's computer | 73% need someone to set up new devices [14]; families help by video call (P10) | **Better by default: nothing to install** | Two macOS permissions plus a model download. No remote setup |
| Custom words for family names and places | Names are what people dictate most | Voice Access has a custom vocabulary [19] | **Has Custom Words** and snippets |
| Microphone check and headset advice | Laptop mics plus a quiet voice give poor results | Partly | Warns when the mic is silent |
| Human help by phone, or a setup session | People born before 1960 prefer phone support (unverified) [51] | Microsoft and Apple have phone support | None |
| Trust signals: signed installer, a named company, a refund promise, no remote access | The FBI advises against unfamiliar software [24] | Built into the operating system, so trusted | Mac notarization and Windows code signing are still open items in `docs/LAUNCH_CHECKLIST.md`. Unsigned builds trigger Gatekeeper and SmartScreen warnings, which this audience reads as danger |

The honest gap over the free tools is short: tolerance of pauses, removal of filler and noise on
older computers, and family-friendly setup. Read-back and a large interface would be new work. The
free tools still win on "nothing to install".

## Scorecard (Gate 0)

**Date:** 27 November 2026. **Data:** 24 posts from 2011–2026 (3 in the last 12 months), the HN
comment API from 27 Nov 2025 to 27 Nov 2026, 7 senior-marketed dictation vendors, 6 senior help
services, and US, UK and EU statistics. Reddit was not reachable.

| Cluster | Posts (window) | Recent (≤12 months) | Budget shown | Paid examples | Buyers | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Older adult or family wants desktop dictation | 24 (2011–2026) | 3, of which 1 is a clear 65+ desktop case | Dragon £680 / $699 named twice (2023); otherwise free tools | 2 Dragon purchases, undated | US, UK | Fails the 20-post bar |

1. **20 or more recent purchase-intent posts: fail.** 1 clear recent case. Most posts end with
   "use the free one". The Reddit gap means this could be understated.
2. **3–5 competitors with public pricing: pass, with a caveat.** Voibe $199 lifetime, LumeVoice
   $79.99/year, Voicy $260 lifetime, Blip $12–15/month (50% off for 60+), Genie 007 £5–10/month,
   Dragon Professional $699–$813 one-time. These are general dictation apps with senior landing
   pages; none shows senior sales. Free built-ins and OpenWhispr compete directly.
3. **50% or better gross margin: fail at $10, pass at $49 or more with setup included.** $9.41 net
   minus $6.67 typical support = 27%. Break-even for 50% is 6.6 minutes per customer.
4. **Nameable watering holes: pass.** AgingCare, Gransnet and Mumsnet Elderly Parents, Parkinson's
   UK forum, HealthUnlocked, Senior Planet, public libraries (70.5% run older-adult tech help), OTs
   (160,000), tech forums for adult children. Reaching them is slow for one person.

**Attention signal (last 3 months):** high on the seller side, with 7 vendors publishing senior or
arthritis pages from August to November 2026. Low on the buyer side: 1 relevant HN thread.

**Decision:** RESEARCH SLOT. The need is real and the channels have names, but paid demand is weak
and the margin fails at $10.

**Risks:**

- Support cost and refunds.
- Distrust of unknown installers.
- Free tools improving on new hardware.
- Crowded senior search results.
- Speech recognition errors with medical speech conditions (Parkinson's, stroke, dementia).
- The audience mostly writes short emails and messages, which phones already handle (P4).

## What would change the verdict (cheapest next test)

1. **One hour on Reddit by a person.** Search r/AgingParents, r/eldercare, r/Parkinsons,
   r/rheumatoid and r/EssentialTremor for "dictation", "voice typing", "speech to text" and
   "Dragon" in the last 12 months. Record the counts and quotes in this file. Re-score if there are
   10 or more recent desktop posts.
2. **A two-week paid test.** Put up a "Voice typing for Mum and Dad, set up for you" page at $49,
   with a 30-minute remote setup included, linked from answers in AgingCare, Gransnet, Mumsnet and
   one HN or MacRumors thread.
   - Pass: 20 paid orders in 30 days, and an average setup time of 30 minutes or less.
   - Fail: fewer than 5 orders. Then reject the niche.
3. **Speech recognition check.** Run Talk2Me's speech model on 30 clips of speakers 70+ with
   long pauses (Common Voice 70s/80s), and on Speech Accessibility Project Parkinson's clips if
   access is granted. Count invented text during pauses.

## What I could not verify

- Reddit posts and subreddit member counts (Reddit was blocked for these tools).
- The Apple Community, AgingCare, Mayo Clinic Connect, HealthUnlocked, Capterra and WebMD posts
  were read only through search excerpts, so some dates are missing.
- Candoo Tech prices, My Best Buy Total at $199.99, Storyworth tiers, Staples' $699 Dragon price,
  the Dragon for Mac discontinuation date, Dimension Data's 63% phone-support figure, the JAMA
  Ophthalmology vision figure, and the 2025 ACM dementia paper.
- Support minutes per customer: no published benchmark exists for this audience; the scenarios
  above are assumptions.
- The Framingham hand-arthritis figures are from 1992–93 data, quoted through secondary sources.

## Sources

Statistics and population

1. AgeTech Collaborative summary of AARP 2026 Tech Trends (device ownership, spending, AI): https://home.agetechcollaborative.org/blogs/mark-ogilbee/2026/01/15/the-tech-habits-defining-adults-50-plus-in-2026
2. AARP, 2026 Tech Trends and Adults 50+, fielded 9 Sep – 6 Oct 2025, n=3,838 (methodology from search excerpt; the AARP page refused direct fetching): https://www.aarp.org/pri/topics/technology/internet-media-devices/2026-technology-trends-older-adults/
3. Pew Research Center, Mobile Fact Sheet (2026 survey, smartphone 79% of 65+): https://www.pewresearch.org/internet/fact-sheet/mobile/
4. US Census Bureau, Computer and Internet Use in the United States: 2021 (ACS-56), Table 1: https://www2.census.gov/library/publications/2024/demo/acs-56.pdf
5. US Census Bureau, Vintage 2024 estimates, 65+ population 61.2 million: https://www.census.gov/newsroom/press-releases/2025/older-adults-outnumber-children.html
6. Age UK, Facts and figures about digital inclusion and older people (July 2025), citing Ofcom Adults' Media Literacy Tracker 2024 Table 30 and Understanding Society Wave 14: https://www.ageuk.org.uk/siteassets/documents/reports-and-publications/reports-and-briefings/active-communities/internet-use-statistics-july-2025-1.pdf
7. Eurostat API, datasets isoc_ci_dev_i (devices), isoc_ci_ifp_iu (internet use), isoc_ec_ib20 and isoc_ec_ibgs (online purchases, software downloads, app subscriptions), demo_pjangroup (population), EU27_2020, 2025: https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_ci_dev_i
8. Pew Research Center, Tech adoption among 65+ (2021): https://www.pewresearch.org/short-reads/2022/01/13/share-of-those-65-and-older-who-are-tech-users-has-grown-in-the-past-decade/
9. CDC MMWR, Prevalence of Diagnosed Arthritis, United States, 2019–2021 (Table 1: 47.3% of 65+): https://www.cdc.gov/mmwr/volumes/72/wr/mm7241a1.htm
10. Framingham hand osteoarthritis (Zhang et al. 2002), via search excerpts: https://pmc.ncbi.nlm.nih.gov/articles/PMC3867970 and https://ghdx.healthdata.org/record/prevalence-symptomatic-hand-osteoarthritis-and-its-impact-functional-status-among-elderly
11. Louis & McCreary 2021, How Common is Essential Tremor?: https://pmc.ncbi.nlm.nih.gov/articles/PMC8269764/
12. Parkinson's Foundation statistics: https://www.parkinson.org/understanding-parkinsons/statistics
13. JAMA Ophthalmology, vision impairment using NHATS (search excerpt): https://jamanetwork.com/journals/jamaophthalmology/article-abstract/2800246
14. Pew Research Center, Barriers to adoption and attitudes towards technology (2017): https://www.pewresearch.org/internet/2017/05/17/barriers-to-adoption-and-attitudes-towards-technology/

Dragon and the free built-in tools

15. Nuance Dragon Professional page (no price, Windows only) and the old buy page redirecting to Microsoft health: https://dragon.nuance.com/en-us/dragon-professional and https://www.microsoft.com/health-solutions
16. Nuance advisory 29838 (Dragon Home 15 end of sale on 27 Feb 2023): https://nuance.custhelp.com/app/answers/detail/a_id/29838/
17. Apple App Store, Dragon Anywhere (sale ended 1 July 2026): https://apps.apple.com/us/app/dragon-anywhere/id1024652126
18. Apple, Use Dictation on Mac: https://support.apple.com/guide/mac-help/use-dictation-mh40584/mac
19. Microsoft, Get started with voice access: https://support.microsoft.com/en-us/topic/get-started-with-voice-access-bd2aa2dc-46c2-486c-93ae-3d75f7d053a4
20. Microsoft, Use voice typing to talk instead of type on your PC: https://support.microsoft.com/en-us/accessibility/windows/use-voice-typing-to-talk-instead-of-type-on-your-pc
21. Microsoft, Easier Tech Access for Seniors (1 Oct 2024): https://www.microsoft.com/en-us/windows/learning-center/making-technology-easier-accessible-seniors-windows
22. Apple, Allow accessibility apps to access your Mac: https://support.apple.com/guide/mac-help/allow-accessibility-apps-to-access-your-mac-mh43185/mac

Scams

23. FBI IC3, 2025 Internet Crime Report, Elder Fraud section (pp. 44–46): https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf
24. FBI IC3 PSA, tech-support impersonation scams (Nov 2022): https://www.ic3.gov/PSA/2022/PSA221110

Senior products and services

25. SeniorLiving.org, Consumer Cellular GrandPad review (4 Dec 2025): https://www.seniorliving.org/cell-phone/consumer-cellular/grandpad/
26. Stripe pricing (card fees, disputes, refunds): https://stripe.com/pricing
27. Paddle pricing: https://www.paddle.com/pricing
28. Lemon Squeezy pricing: https://www.lemonsqueezy.com/pricing
29. Papa: https://get.papa.com/
30. Which? Tech Support membership: https://signup.which.co.uk/tech-support
31. Candoo Tech FAQ (membership contents, hours): https://lute-grouse-drg2.squarespace.com/faq
32. P1, Hacker News comment by INTPenis, 8 Oct 2026: https://news.ycombinator.com/item?id=50008908
32b. Cyber-Seniors, best tech support services for seniors (Candoo prices, unverified): https://cyberseniors.org/?p=14695
33. Tom's Guide and NerdWallet on My Best Buy membership (unverified price): https://www.tomsguide.com/news/my-best-buy-membership-plans and https://www.nerdwallet.com/article/finance/my-best-buy-memberships
34. Senior Planet from AARP, hotline: https://www.aarp.org/advocacy/senior-planet-technology-hotline/
35. Storyworth, capture a life story by voice: https://welcome.storyworth.com/blog/capture-life-story-by-voice
36. Chapter blog, Storyworth pricing (unverified): https://blog.chapter.pub/storyworth-pricing/

Dictation apps marketing to seniors

37. Voibe, Best Dictation Software for Seniors (updated 12 Oct 2026): https://www.getvoibe.com/resources/best-dictation-software-for-seniors/
38. LumeVoice, seniors page (updated 20 Oct 2026): https://lumevoice.com/accessibility/seniors/
39. Voicy, 7 Best Dictation Software for Seniors in 2026 (10 Nov 2026): https://usevoicy.com/blog/best-dictation-software-for-seniors/
40. Blip AI, Best Dictation Software for Seniors (18 Nov 2026): https://www.blipai.app/blog/best-dictation-software-for-seniors
41. Genie 007, Voice to Text for Seniors (29 Aug 2026): https://genie007.com/best-voice-to-text-for-seniors/
42. Willow, senior voice-to-text software (Sep–Nov 2026): https://willowvoice.com/blog/senior-voice-to-text-software
43. Voibe, Best Dictation Software for Arthritis (updated 12 Oct 2026): https://www.getvoibe.com/resources/best-dictation-software-for-arthritis/
43b. OpenWhispr, Free Dictation App for Arthritis: https://openwhispr.com/use-cases/arthritis
44. Sprecho, Is Dragon discontinued? (Oct 2026; competitor blog citing Nuance advisories): https://sprecho.ai/blog/is-dragon-discontinued-status-of-every-dragon-product-2026
45. Quill, Dragon Professional v16 ($812.99, live): https://www.quill.com/nuance-dragon-professional-v16-1-user-windows-download-sn-dp09a-g00-160/cbs/55478633.html
46. TechRadar, Dragon Professional review ($699; Mac app discontinued in 2018): https://www.techradar.com/nz/reviews/dragon-professional-review
47. Google, Type with your voice (Docs): https://support.google.com/docs/answer/4492226
48. Speechify pricing: https://speechify.com/pricing/
49. Otter pricing: https://otter.ai/pricing

Support benchmarks

50. MetricNet 2023 service and support benchmarks (via BrightTALK): https://www.brighttalk.com/resource/core/447335/benchmarking-roundup---summary-of-2023-service-and-support-benchmarks-v3_954461.pdf
51. TELUS International, tech customer service for seniors (Dimension Data figure; page refused fetching, search excerpt only): https://www.telusinternational.com/insights/customer-experience/article/tech-customer-service-seniors

Speech recognition research

52. Zahiri, asr-age-gap (unreviewed analysis of Common Voice 17 with Whisper large-v3): https://github.com/Kayvan-Zahiri/asr-age-gap
53. UC Berkeley MIDS capstone, AgeVoicE (2025): https://www.ischool.berkeley.edu/programs/mids/capstone/varianaward/2025c-fall/agevoice-evaluating-voice-ai-aging-place
54. Vipperla, Renals & Frankel, Longitudinal study of ASR performance on ageing voices (Interspeech 2008): https://www.cstr.inf.ed.ac.uk/downloads/publications/2008/vipperla_is08.pdf
55. Vipperla, Renals & Frankel, Ageing Voices (EURASIP 2010; search excerpt): https://rd.springer.com/content/pdf/10.1155/2010/525783.pdf
56. Moro-Velazquez et al., ASR performance in speakers with Parkinson's disease (Interspeech 2019): https://pure.tudelft.nl/ws/portalfiles/portal/57713236/2993.pdf
57. ACM 2025, Challenges in ASR for adults with (cognitive impairment) (search excerpt; not opened): https://dl.acm.org/doi/pdf/10.1145/3772318.3791581
58. Koenecke et al., Careless Whisper: Speech-to-Text Hallucination Harms (FAccT 2024): https://arxiv.org/abs/2402.08021

Channels

59. BMC Rheumatology 2020, subreddit sizes table: https://bmcrheumatol.biomedcentral.com/articles/10.1186/s41927-020-00163-2/tables/1
60. Gransnet, about: https://www.gransnet.com/info/about
61. ALA / Public Library Association, 2025 services survey (released June 2026): https://www.ala.org/news/2026/06/new-pla-data-reveals-public-libraries-boosted-support-food-security-health-and
62. US Bureau of Labor Statistics, Occupational Therapists: https://www.bls.gov/ooh/healthcare/occupational-therapists.htm
63. AbilityNet, Rheumatoid arthritis and computing factsheet (Jan 2025): https://abilitynet.org.uk/factsheets/rheumatoid-arthritis-and-computing
64. Feedspot, senior YouTube channels: https://videos.feedspot.com/senior_youtube_channels/

Posts P1–P24 are linked in the table in section 2.
