// The course, in book order. Steps are in our own words; scripts written by
// the book's author are pasted in by the user and stay on their devices.
import type { Lesson, LookSpec, PlayMode, Track } from "./types";

export const TRACKS: { track: Track; title: string }[] = [
  { track: "voice", title: "Voice" },
  { track: "body", title: "Body" },
  { track: "bridge", title: "Into the real world" },
  { track: "stories", title: "Stories" },
  { track: "listening", title: "Listening" },
];

const BASELINE_PROMPT =
  "Talk for a minute and a half about something that happened to you this week. Don't plan it, and don't stop to fix anything.";

/** Public-domain readings (Aesop, in G. F. Townsend's 1867 translation). */
export const PASSAGES = {
  northWind:
    "The North Wind and the Sun disputed as to which was the most powerful, and agreed that he should be declared the victor who could first strip a wayfaring man of his clothes. The North Wind first tried his power and blew with all his might, but the keener became his blasts, the closer the Traveler wrapped his cloak around him, until at last, resigning all hope of victory, the Wind called upon the Sun to see what he could do. The Sun suddenly shone out with all his warmth. The Traveler no sooner felt his genial rays than he took off one garment after another, and at last, fairly overcome with heat, undressed and bathed in a stream that lay in his path. Persuasion is better than Force.",
  hare: 'A Hare one day ridiculed the short feet and slow pace of the Tortoise, who replied, laughing: "Though you be swift as the wind, I will beat you in a race." The Hare, believing her assertion to be simply impossible, assented to the proposal; and they agreed that the Fox should choose the course and fix the goal. On the day appointed for the race the two started together. The Tortoise never for a moment stopped, but went on with a slow but steady pace straight to the end of the course. The Hare, lying down by the wayside, fell fast asleep. At last waking up, and moving as fast as he could, he saw the Tortoise had reached the goal, and was comfortably dozing after her fatigue. Slow but steady wins the race.',
  // Pause marks are ours: / one beat, // two, /// three.
  foxMarked:
    'A famished Fox / saw some clusters of ripe black grapes // hanging from a trellised vine. /// She resorted to all her tricks / to get at them, // but wearied herself in vain, / for she could not reach them. /// At last she turned away, // hiding her disappointment / and saying: // "The Grapes are sour, / and not ripe as I thought."',
};

/** Marshmemos' own pace scale, in words per minute. */
export const GEARS = [90, 105, 120, 135, 150, 165, 180, 195, 210, 10_000].map((up_to_wpm, i) => ({
  gear: i + 1,
  up_to_wpm,
}));

const EMOTIONS = ["Happy", "Sad", "Angry", "Afraid", "Surprised", "Disgusted", "Proud"];
const VOLUME = [
  "Barely a whisper",
  "Soft, for one person close by",
  "A quiet room",
  "Calm conversation",
  "Normal talking",
  "Across a table",
  "Across a room",
  "To a small group",
  "To a hall",
  "As loud as you can without shouting",
];

const voiceLook = (
  questions: string[],
  guess: string,
  extra: Partial<LookSpec> = {},
): LookSpec => ({
  modes: ["audio_only", "muted", "normal"] as PlayMode[],
  questions,
  guess,
  ...extra,
});

const CORE: Lesson[] = [
  {
    number: 1,
    track: "voice",
    title: "Voice baseline",
    kind: "baseline",
    minutes: 5,
    framing: "head_and_shoulders",
    camera: "back",
    summary: '90 seconds of unscripted talk: your honest "before" for the voice lessons.',
    setup: [
      "Sit down with the camera at eye level, about an arm's length away.",
      "Frame your head and shoulders inside the outline.",
      "Talk for at least a minute; it stops by itself at a minute and a half.",
      "You won't watch it yet: it stays sealed until lesson 2.",
    ],
    prompt: BASELINE_PROMPT,
  },
  {
    number: 2,
    track: "voice",
    title: "Emotional tone",
    kind: "practice",
    minutes: 15,
    lens: "Emotion range",
    skill: "voice",
    summary: "One sentence said seven ways, one emotion at a time.",
    setup: ["You'll watch your baseline twice: first only listening, then with the sound off."],
    look: {
      modes: ["audio_only", "muted", "normal"],
      questions: [
        "Listening only: does your voice change with what you're saying, or stay on one level?",
        "Sound off: does your face show anything you feel?",
      ],
      guess: "How much feeling comes through, from 1 (none) to 10 (all of it)?",
      coach: ["voice"],
    },
    stretch: {
      kind: "cards",
      script: "I didn't expect to see you here today.",
      cards: EMOTIONS.map((e) => ({
        title: e,
        say: `Say the line ${e.toLowerCase()}: let your face go first, then your voice.`,
      })),
    },
  },
  {
    number: 3,
    track: "voice",
    title: "Speaking pace",
    kind: "practice",
    minutes: 20,
    lens: "Speaking rate",
    camera: "front",
    skill: "pace",
    summary: "A passage read three ways: natural, slow and fast, timed to your gear.",
    setup: [
      "Your gear is your pace from 1 (very slow) to 10 (very fast), worked out from how long each read takes.",
    ],
    look: voiceLook(
      ["Listening only: is your pace easy to follow?", "Do you speed up when you're unsure?"],
      "What gear do you think you talk in, from 1 (very slow) to 10 (very fast)?",
    ),
    stretch: {
      kind: "cards",
      script: PASSAGES.northWind,
      pace: true,
      selfViewOff: true,
      cards: [
        { title: "Natural", say: "Read it the way you'd normally talk." },
        { title: "Slow", say: "Read it slowly, as if to someone hearing it for the first time." },
        { title: "Fast", say: "Read it fast, as fast as you can stay clear." },
      ],
    },
  },
  {
    number: 4,
    track: "voice",
    title: "Pitch range",
    kind: "practice",
    minutes: 15,
    lens: "Melody and sentence endings",
    camera: "front",
    skill: "pitch",
    summary: "A children's story read with your pitch gliding from low to high.",
    setup: ["Find your lowest and highest notes first, then use the space between them."],
    look: voiceLook(
      [
        "Listening only: does your voice move, or stay on one note?",
        "Do your sentences end going down, or up like questions?",
      ],
      "How much does your pitch move, from 1 (one note) to 10 (a lot)?",
      { coach: ["voice"] },
    ),
    stretch: {
      kind: "cards",
      script: PASSAGES.hare,
      selfViewOff: true,
      cards: [
        { title: "Lowest note", say: 'Hum "mmm" as low as you comfortably can.' },
        { title: "Highest note", say: 'Hum "mmm" as high as you comfortably can.' },
        { title: "Glide", say: "Slide slowly from your lowest note to your highest and back." },
        {
          title: "The story",
          say: "Read the story, letting your voice glide on the words that matter.",
        },
      ],
    },
  },
  {
    number: 5,
    track: "voice",
    title: "Volume control",
    kind: "practice",
    minutes: 10,
    lens: "Volume",
    skill: "volume",
    summary: "One line climbing from level 1 to 10 and back down.",
    setup: ["Each card is a level; say the line once at each one."],
    look: voiceLook(
      [
        "Listening only: is your volume right for the room?",
        "Does it drop at the ends of sentences?",
      ],
      "How loud are you, from 1 (whisper) to 10 (as loud as you can)?",
      { coach: ["voice"] },
    ),
    stretch: {
      kind: "cards",
      script: "Here is the plan for this week.",
      cards: [
        ...VOLUME.map((say, i) => ({ title: `Level ${i + 1}`, say })),
        ...VOLUME.slice(0, 9)
          .reverse()
          .map((say, i) => ({ title: `Level ${9 - i}`, say })),
      ],
    },
  },
  {
    number: 6,
    track: "voice",
    title: "Pauses and fillers",
    kind: "practice",
    minutes: 25,
    lens: "Silences, then non-words and filler words",
    camera: "front",
    skill: "pauses",
    summary: "A passage read with its pauses marked, then a count of your ums and likes.",
    setup: [
      "Count in two passes: first the sounds that aren't words, then the words used as filler.",
    ],
    look: voiceLook(
      [
        "First pass: tap each um, uh or er.",
        'Second pass: tap each filler word, like "like", "so" or "you know".',
      ],
      "How smooth does it sound, from 1 (lots of filler) to 10 (none)?",
      {
        counters: ["Silences of a second or more", "Non-words (um, uh)", "Filler words (like, so)"],
        measureSilences: "Silences of a second or more",
        fillers: true,
      },
    ),
    stretch: {
      kind: "cards",
      script: PASSAGES.foxMarked,
      selfViewOff: true,
      cards: [
        {
          title: "Read with the pauses",
          say: "/ is a one-beat pause, // two beats, /// three. Hold each one.",
        },
      ],
    },
  },
  {
    number: 7,
    track: "body",
    title: "Body baseline",
    kind: "baseline",
    minutes: 5,
    framing: "full_body",
    camera: "back",
    summary: '90 seconds standing, the whole of you in frame: your "before" for the body lessons.',
    setup: [
      "Stand up. Put the camera at chest height, two or three steps away.",
      "Fit your whole body, head to feet, inside the outline.",
      "Talk for at least a minute; it stops by itself at a minute and a half.",
      "It stays sealed until lesson 8.",
    ],
    seated: {
      summary: '90 seconds sitting, head to knees in frame: your "before" for the body lessons.',
      setup: [
        "Sit on a firm chair without arms, feet flat. Put the camera at chest height, two or three steps away.",
        "Fit yourself, head to knees, inside the outline.",
        "Talk for at least a minute; it stops by itself at a minute and a half.",
        "It stays sealed until lesson 8.",
      ],
    },
    prompt: BASELINE_PROMPT,
  },
  {
    number: 8,
    track: "body",
    title: "Posture",
    kind: "practice",
    minutes: 15,
    lens: "Shoulders, chest, head and weight",
    framing: "full_body",
    camera: "back",
    skill: "posture",
    summary: "A quick grounding reset, then the same answer again.",
    setup: ["Watch with the sound off: only your body tells the story."],
    look: {
      modes: ["muted", "normal"],
      questions: [
        "Are your shoulders level and down, or raised?",
        "Is your head over your shoulders, or pushed forward?",
        "Is your weight even, or shifting from foot to foot?",
      ],
      guess: "How grounded do you look, from 1 (not at all) to 10 (completely)?",
      coach: ["posture"],
    },
    stretch: {
      kind: "cards",
      before: [
        "Stand with your feet under your hips, weight even on both.",
        "Roll your shoulders up, back and down.",
        "Lift through the top of your head.",
        "Breathe out slowly.",
      ],
      cards: [{ title: "Again, grounded", say: BASELINE_PROMPT }],
    },
  },
  {
    number: 9,
    track: "body",
    title: "Gestures",
    kind: "practice",
    minutes: 15,
    lens: "Where your hands are",
    framing: "full_body",
    camera: "back",
    skill: "gestures",
    summary: "Five lines, each with a different kind of gesture.",
    setup: ["Keep your hands between your belly and your eyes, where people can see them."],
    look: {
      modes: ["muted", "normal"],
      questions: ["Where are your hands: hidden, still, or moving with what you say?"],
      counters: ["Hands hidden or in pockets", "Gestures that match the words"],
      guess: "How much do your hands help you talk, from 1 (not at all) to 10 (a lot)?",
      coach: ["gestures"],
    },
    stretch: {
      kind: "cards",
      cards: [
        { title: "Size", say: 'Show how big: "It was a huge box, this wide."' },
        { title: "Counting", say: 'Count on your fingers: "There are three reasons."' },
        { title: "Place", say: 'Point to where it is: "The door is over there."' },
        { title: "Open palms", say: 'Show you mean it: "I have nothing to hide."' },
        { title: "Shape", say: 'Draw it in the air: "The road curved like this."' },
      ],
    },
  },
  {
    number: 10,
    track: "body",
    title: "Facial expression",
    kind: "practice",
    minutes: 15,
    lens: "Resting face, brows and jaw",
    camera: "front",
    skill: "face",
    summary: "Seven emotion selfies before and after a face warm-up.",
    setup: ["Take seven selfies, warm up your face, then take them again."],
    look: {
      modes: ["muted"],
      questions: [
        "With the sound off: what does your face do when you're not smiling?",
        "Do your eyebrows move?",
      ],
      guess: "How much does your face show, from 1 (very little) to 10 (everything)?",
      coach: ["expression"],
    },
    stretch: {
      kind: "photos",
      cards: EMOTIONS.map((e) => ({
        title: e,
        say: `Show ${e.toLowerCase()} with your face only.`,
      })),
      warmUp: [
        "Raise and drop your eyebrows five times.",
        "Open your mouth wide, then close it.",
        "Smile with your eyes only.",
        "Puff out your cheeks and let go.",
        "Scrunch your whole face, then let it go loose.",
      ],
    },
  },
  {
    number: 11,
    track: "body",
    title: "Purposeful movement",
    kind: "practice",
    minutes: 15,
    lens: "Moving on purpose",
    framing: "full_body",
    camera: "back",
    skill: "movement",
    summary: "Three answers from three spots on the floor, quiet while you move.",
    setup: ["Mark three spots in front of the camera: left, middle and right."],
    seated: {
      summary: "Three answers, each facing a different spot, quiet while you turn.",
      setup: ["Pick three spots to face from your chair: left, middle and right."],
      cards: [
        "Turn toward the left spot and settle, then say why your topic matters.",
        "Turn to the middle without talking. Settle, then say what happened.",
        "Turn to the right without talking. Settle, then say what's next.",
      ],
    },
    look: {
      modes: ["muted", "normal"],
      questions: ["Do your feet move with purpose, or drift and shuffle?"],
      counters: ["Shuffles or rocking"],
      guess: "How purposeful is your movement, from 1 to 10?",
      coach: ["movement"],
    },
    stretch: {
      kind: "cards",
      cards: [
        { title: "Left spot", say: "Plant your feet, then say why your topic matters." },
        {
          title: "Middle spot",
          say: "Walk here without talking. Plant your feet, then say what happened.",
        },
        {
          title: "Right spot",
          say: "Walk here without talking. Plant your feet, then say what's next.",
        },
      ],
    },
  },
  {
    number: 12,
    track: "body",
    title: "Eye contact",
    kind: "mission",
    minutes: 15,
    lens: "Where your eyes go, and for how long",
    framing: "head_and_shoulders",
    camera: "back",
    skill: "eye contact",
    summary: "90 seconds holding the lens, then a week of eye contact with real people.",
    setup: ["Put the camera at eye level: the lens is the eyes of the person you're talking to."],
    look: {
      modes: ["muted", "normal"],
      questions: ["Where do your eyes go when you think?", "How long do you look away?"],
      counters: ["Times you looked away"],
      guess: "How well do you hold eye contact, from 1 to 10?",
      coach: ["eyes"],
      coachCounters: { "Times you looked away": "Times you looked away" },
    },
    stretch: {
      kind: "cards",
      cards: [
        { title: "Hold the lens", say: "Talk for 90 seconds, keeping your eyes on the lens." },
      ],
    },
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        "For a week, practise eye contact with the people you talk to.",
        "Check in once a day; the lesson finishes after the week.",
      ],
      question: "Did you practise eye contact today?",
      steps: [
        "Level 1: hold eye contact through one full sentence.",
        "Level 2: hold it through a whole thought.",
        "Level 3: in a group, give each person a sentence of eye contact.",
      ],
    },
  },
  {
    number: 13,
    track: "bridge",
    title: "Real-world ladder",
    kind: "mission",
    minutes: 5,
    skill: "conversations",
    summary: "Greet, then compliment, then talk: each step opens once it feels easy.",
    setup: ["First, read back the notes you wrote at the end of each lesson."],
    reviewNotes: true,
    mission: {
      kind: { type: "ladder", levels: ["Greet", "Compliment", "Conversation"] },
      brief: [
        "Climb three steps with people you meet, one at a time.",
        "A step is passed after three check-ins that felt easy (4 or 5 out of 5).",
      ],
      question: "Did you do this step today?",
      steps: [
        "Greet someone you don't usually talk to.",
        "Give someone a sincere, specific compliment.",
        "Start a conversation and keep it going for a few minutes.",
      ],
    },
  },
];

/** The Stories track: collect moments, bank them, then shape and tell them. */
export const STORIES: Lesson[] = [
  {
    number: 14,
    track: "stories",
    title: "Spark collecting",
    kind: "mission",
    minutes: 2,
    skill: "stories",
    summary: "A week of keeping the small moments that made you feel something.",
    setup: [
      "A spark is a moment that moved you: a laugh, a scare, a small win, something someone said.",
      "Keep at least one a day, in a line or a quick voice memo, while it's fresh.",
    ],
    mission: {
      kind: { type: "daily", days: 7 },
      fromSparks: true,
      brief: [
        "Each day, keep one spark. A day counts as soon as it has one.",
        "Don't judge them: small and ordinary is fine. Stories grow from them later.",
        "Sparks you add from the Sparks tab count too.",
      ],
      question: "Keep today's spark",
    },
  },
  {
    number: 15,
    track: "stories",
    title: "Story banks",
    kind: "practice",
    minutes: 20,
    skill: "stories",
    story: "bank",
    summary: "Three banks of one-line stories: high stakes, vulnerable and funny.",
    setup: [
      'Write each story as one line you\'d recognise later: "The night the car broke down outside Leeds."',
      "Aim for three in each bank. Your sparks are there to borrow from.",
      "For each vulnerable story, mark whether it still hurts (a wound) or has healed enough to tell (a scar). Only tell scars.",
    ],
  },
  {
    number: 16,
    track: "stories",
    title: "Story baseline",
    kind: "baseline",
    minutes: 10,
    framing: "head_and_shoulders",
    camera: "front",
    summary: 'Your weakest story, told as you\'d tell it today: your "before" for stories.',
    setup: [
      "Pick the story from your banks that you find hardest to tell well.",
      "Tell it once, without preparing, up to three minutes. It stays sealed until the next lesson.",
    ],
    prompt:
      "Tell the story you picked, as you would to a friend. Don't plan it, and don't stop to fix anything.",
    recordMs: { min: 45_000, max: 180_000 },
  },
  {
    number: 17,
    track: "stories",
    title: "Story structure",
    kind: "practice",
    minutes: 45,
    lens: "The spark, the details, the point",
    framing: "head_and_shoulders",
    camera: "front",
    skill: "storytelling",
    story: "build",
    summary: "Rebuild the story around its spark, its details and its point, then tell it again.",
    setup: [
      "Watch your story baseline first, then rebuild the same story step by step.",
      "You'll write a short script and read it to the camera.",
    ],
    look: {
      modes: ["normal", "audio_only"],
      questions: [
        "Where is the moment it turns: the spark?",
        "Can you see who, where and when, or is it vague?",
        "Is there a point at the end, or does it just stop?",
      ],
      guess: "How well does the story land, from 1 to 10?",
      coach: ["voice"],
    },
    stretch: {
      kind: "cards",
      cards: [
        { title: "Tell it", say: "Read your script to the lens, slowly, as if to one person." },
      ],
      selfViewOff: true,
    },
  },
  {
    number: 18,
    track: "stories",
    title: "Linking a story",
    kind: "practice",
    minutes: 20,
    skill: "storytelling",
    story: "link",
    summary:
      "Find what your story is about, then a sentence that brings it into two different conversations.",
    setup: [
      "Pick a story you've built. List what it's about in single words.",
      "Then write a bridge sentence that would lead into it in two different situations.",
    ],
  },
  {
    number: 19,
    track: "stories",
    title: "Reframing a hard memory",
    kind: "practice",
    minutes: 15,
    skill: "reflection",
    story: "reframe",
    optional: true,
    summary: "An optional, private page for a memory that still hurts. You can skip it.",
    setup: [
      "This one is optional. It's for a story you marked as a wound, if you want to look at it again.",
      "What you write stays on this device. It's never shared, and you can stop at any point.",
    ],
  },
];

/** The Listening track: practice in real conversations, checked in daily. */
const LISTENING_TRAPS = [
  "Judging what they say",
  "Jumping in with advice",
  "Topping their story with mine",
  "Guessing what they mean",
  "Drifting off",
];

export const LISTENING: Lesson[] = [
  {
    number: 20,
    track: "listening",
    title: "Go deeper with people",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "A week of small talk that goes one step further, with two people you know.",
    setup: [
      "Pick two people: one you see often, one you'd like to know better.",
      "Each day, take one conversation with one of them a step past the usual.",
    ],
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        'When someone asks how you are, give a real answer: one true detail instead of "fine".',
        'When you ask them, follow up with a question that invites a story: "What was the best part?", "How did that happen?"',
        "Over a meal, try a round of the day's high, low and one surprising thing.",
      ],
      question: "Did you take a conversation a step deeper today?",
      people: ["Someone I see often", "Someone I'd like to know better"],
    },
  },
  {
    number: 21,
    track: "listening",
    title: "Three questions first",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "Three conversations where you ask three questions before you share anything.",
    setup: [
      "You'll need three conversations: with someone close, a colleague, and someone you don't know well.",
    ],
    mission: {
      kind: {
        type: "count",
        slots: ["Someone close to me", "A colleague", "Someone I don't know well"],
      },
      brief: [
        "In each conversation, ask three questions before you say anything about yourself.",
        "Mix them: one about what happened, one about how they felt, one about what's next.",
        "If you catch yourself about to share, turn it into a question instead.",
      ],
      question: "Did you ask three questions before sharing?",
      steps: [
        "Someone close to you: a partner, friend or family member.",
        "A colleague or classmate.",
        "Someone you don't know well: a neighbour, a shop owner, a new acquaintance.",
      ],
    },
  },
  {
    number: 22,
    track: "listening",
    title: "Spot your listening trap",
    kind: "mission",
    minutes: 3,
    skill: "listening",
    summary: "A week of noticing which habit pulls you out of listening.",
    setup: [
      "Each evening, think back to one conversation and name the trap you fell into, if any.",
    ],
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        "Everyone has a habit that pulls them away from the other person. This week, find yours.",
        "Warning signs: you're planning your reply, you're itching to fix it, you've stopped hearing the words.",
        "The app counts your picks and names your most common trap.",
      ],
      question: "Did you notice your listening today?",
      traps: LISTENING_TRAPS,
    },
  },
  {
    number: 23,
    track: "listening",
    title: "Listening for words",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "A week of catching the word that carries weight, and asking about it.",
    setup: ["In conversations this week, listen for the word someone leans on or repeats."],
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        "Notice: a word said with extra weight, said twice, or that seems chosen with care.",
        'Say it back: "Exhausting?" and let them carry on.',
        'Ask about it: "What made it exhausting?" The word is usually the door to what matters.',
      ],
      question: "Did you catch a weighted word and ask about it today?",
      steps: ["Notice the word.", "Say it back to them.", "Ask about it."],
    },
  },
  {
    number: 24,
    track: "listening",
    title: "Listening for emotion",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "Three conversations where you listen for the feeling under the facts.",
    setup: [
      "Warm up with a word game: each person says a word starting with the last letter of the other's word. It trains you to listen to the end.",
    ],
    mission: {
      kind: {
        type: "count",
        slots: ["Conversation 1", "Conversation 2", "Conversation 3"],
      },
      brief: [
        'Listen for the feeling, not just the story. Name it gently: "That sounds frustrating."',
        'Before you respond, ask: "Do you want help with it, or do you want me to just listen?"',
        "Keep the cue card open to recognise what you hear.",
      ],
      question: "Did you name a feeling and ask whether they wanted help or a listener?",
      reference: {
        title: "Emotion cues",
        lines: [
          'Frustrated: clipped words, sighs, "again" and "always".',
          "Worried: questions about what if, a faster pace.",
          "Sad: a lower, slower voice, trailing off.",
          "Excited: speeding up, louder, more detail.",
          "Proud: lingering on what they did, a small smile.",
          "Hurt: going quiet, short answers after something was said.",
          'Overwhelmed: lists, "so much", losing the thread.',
          "Embarrassed: laughing it off, changing the subject.",
          "Lonely: mentioning being on their own, long pauses.",
          'Relieved: a long breath out, "finally".',
        ],
      },
    },
  },
  {
    number: 25,
    track: "listening",
    title: "Listening for voice cues",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "A week of hearing what changes in someone's voice, and following it.",
    setup: ["Listen for the moment someone's voice shifts: faster, slower, softer, flatter."],
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        "Notice: a change in pace, pitch or volume, or a pause that's longer than usual.",
        'Reflect it lightly: "You slowed down when you mentioned your sister."',
        "Follow it: ask one more question about that part and let them take it where they want.",
      ],
      question: "Did you notice a change in someone's voice and follow it today?",
      steps: ["Notice the change.", "Say what you heard.", "Ask about it."],
    },
  },
  {
    number: 26,
    track: "listening",
    title: "Listening for body cues",
    kind: "mission",
    minutes: 5,
    skill: "listening",
    summary: "A week of noticing what someone's body says, then the course's last One Thing.",
    setup: [
      "Watch for shifts: crossed arms, a turned shoulder, a face that changes before the words do.",
    ],
    mission: {
      kind: { type: "daily", days: 7 },
      brief: [
        "Notice: posture, hands and face, especially when they change.",
        'Name it kindly, if it fits: "You lit up when you talked about that."',
        "Give it room: a pause, a nod, and no rush to fill the silence.",
      ],
      question: "Did you notice a body cue and give it room today?",
      steps: ["Notice the change.", "Name it kindly.", "Leave space."],
    },
  },
];

/** The whole course, in book order. */
export const LESSONS: Lesson[] = [...CORE, ...STORIES, ...LISTENING];

export const lessonOf = (n: number) => LESSONS.find((l) => l.number === n);

/** Baselines record and seal at least this long, and stop at the maximum. */
export const BASELINE_MIN_MS = 60_000;
export const BASELINE_MAX_MS = 90_000;

/** Lessons that only need the voice: with the camera off, they record sound alone. */
export const voiceOnlyOk = (lesson: Lesson) =>
  lesson.track === "voice" || lesson.track === "stories";

/** A lens for a recording with no picture: the sound-off pass is dropped. */
export function lookForSound(look: LookSpec, audioOnly: boolean | undefined): LookSpec {
  if (!audioOnly) return look;
  const modes = look.modes.filter((m) => m !== "muted");
  return { ...look, modes: modes.length ? modes : ["normal"] };
}

/** The order lessons open in: the book's, or with the Body track first, for
 * anyone who'd rather start with what can be seen than what's heard. */
export function pathOrder(bodyFirst: boolean): number[] {
  const all = LESSONS.map((l) => l.number);
  if (!bodyFirst) return all;
  const of = (track: Track) => LESSONS.filter((l) => l.track === track).map((l) => l.number);
  const first = [...of("body"), ...of("voice")];
  return [...first, ...all.filter((n) => !first.includes(n))];
}
