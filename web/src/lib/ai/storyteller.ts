/**
 * The free Prompt Assistant (used until a Claude key is added): no AI, so it can't truly understand an idea, but it
 * spots what the idea is about, picks a matching place, lines and story shape, and sizes the shots to the length.
 * Every tap is a little different.
 */

type Mood = "funny" | "cinematic" | "emotional" | "epic";

interface Theme {
  words: RegExp;
  places: string[];
  lines: { hook: string[]; react: string[]; end: string[] };
  twists: string[];
  /** Extra moments, each with a line, so longer videos stay full of action. {A} and {B} are the characters. */
  beats: string[];
  light: string;
}

const THEMES: Record<string, Theme> = {
  food: {
    words: /pizza|cake|cook|chef|kitchen|burger|food|eat|bake|cookie|pancake|restaurant|taco|ice cream|sandwich|lunch|dinner|breakfast/i,
    places: ["a busy restaurant kitchen", "a cosy home kitchen", "a little pizza shop", "a food truck on a sunny street"],
    lines: { hook: ["Okay. This is my moment.", "Watch and learn.", "Nobody touch it."], react: ["Wait… is it supposed to do that?", "Who ate it?!", "Oh no. Oh no no no."], end: ["Ten out of ten. No notes.", "…Delicious.", "Same time tomorrow?"] },
    twists: ["the food comes alive", "it's the best thing anyone has ever tasted", "the dog was the chef all along"],
    beats: ["{B} takes one bite and their eyes go huge: \"WHAT is in this?!\"", "the oven starts smoking; {A} flaps a towel at it: \"It's fine! It's totally fine!\"", "flour explodes everywhere; {A} coughs out a white cloud: \"…Nobody saw that.\"", "a line of hungry customers bangs on the window: \"We want more!\""],
    light: "warm golden kitchen light, steam in the air",
  },
  sport: {
    words: /football|soccer|basketball|goal|match|game|team|coach|score|stadium|race|tennis|baseball|skate|win/i,
    places: ["a packed stadium at night", "a muddy pitch in the rain", "a school gym", "a street court at sunset"],
    lines: { hook: ["Give me the ball.", "This is it. Last chance.", "Everybody's watching."], react: ["No way he got past them!", "Is this really happening?", "Coach, look!"], end: ["Told you.", "That one's for you, Grandma.", "We did it!"] },
    twists: ["the smallest player scores the winning goal", "the ball has a mind of its own", "the whole crowd joins in"],
    beats: ["{A} trips over the ball, rolls, and somehow keeps it: \"I meant to do that!\"", "the rival captain smirks: \"You? Seriously?\"", "the coach throws his cap down: \"Run, run, RUN!\"", "the crowd goes silent as {A} lines up the shot: \"Here goes nothing.\""],
    light: "stadium floodlights, dramatic slow motion",
  },
  school: {
    words: /school|test|exam|teacher|class|homework|student|grade|principal|lesson/i,
    places: ["a noisy classroom", "a school hallway full of lockers", "a library at night", "the school cafeteria"],
    lines: { hook: ["Please don't call on me…", "Who's ready for a pop quiz?", "I totally studied. Kind of."], react: ["Wait, that was today?!", "Did that just happen?", "Act normal. Act normal."], end: ["Best. Day. Ever.", "Same time next week?", "Detention was worth it."] },
    twists: ["the teacher was secretly on their side", "the homework comes to life", "the whole class cheers"],
    beats: ["the teacher spins around: \"Is something funny back there?\"", "{B} slides a note across the desk: \"Don't look now…\"", "the whole class gasps at once: \"OHHH!\"", "{A} sprints down the hallway as the bell rings: \"Not late, not late, not late!\""],
    light: "bright morning light through big windows",
  },
  pet: {
    words: /dog|cat|puppy|kitten|pet|hamster|bird|parrot|bunny|fish|horse/i,
    places: ["a sunny living room", "a backyard with a little fence", "a busy park", "a messy bedroom"],
    lines: { hook: ["Stay. Good boy. STAY.", "Who did this?", "Where's my phone?"], react: ["Did you just… order that?", "Come back here!", "That's not yours!"], end: ["…Fine. You win.", "Best friend forever.", "Who's a good boy?"] },
    twists: ["the pet was planning it the whole time", "the pet saves the day", "the pet can secretly talk"],
    beats: ["the pet knocks a glass off the table while staring at {A}: \"Don't you dare.\"", "{B} bursts out laughing: \"It literally rolled its eyes at you!\"", "a chase through the house, cushions flying: \"Get back here!\"", "the pet sits perfectly still, totally innocent: \"…Meow?\""],
    light: "soft afternoon sunlight",
  },
  love: {
    words: /love|date|crush|kiss|wedding|marry|girlfriend|boyfriend|valentine|propose|romantic/i,
    places: ["a little café on a rainy night", "a park under cherry blossoms", "a rooftop with string lights", "a crowded school dance"],
    lines: { hook: ["Okay, just say hi. Just say hi.", "Is this seat taken?", "I have to tell you something."], react: ["Wait… really?", "I've been waiting all year for this.", "Me too."], end: ["Same time tomorrow?", "Best day of my life.", "So… is that a yes?"] },
    twists: ["they had a crush on each other all along", "the dog plays matchmaker", "the big speech goes hilariously wrong but works anyway"],
    beats: ["{A} trips and spills coffee all over {B}: \"Oh no, I'm so sorry!\"", "{B} laughs instead of getting mad: \"You're kind of a disaster, huh?\"", "their hands touch reaching for the same thing; both freeze: \"…Hi.\"", "{A} turns to the camera, panicking: \"Act cool. ACT COOL.\""],
    light: "warm string lights, soft focus",
  },
  holiday: {
    words: /christmas|santa|snow|holiday|halloween|easter|new year|present|gift|thanksgiving|winter/i,
    places: ["a snowy town square with a giant tree", "a cosy living room by the fireplace", "a busy mall decorated for the holidays", "a snowy front yard"],
    lines: { hook: ["All I want is one thing this year.", "Is that… Santa?", "Don't open it yet!"], react: ["You came back!", "It's exactly what I wished for.", "How did you know?"], end: ["Best Christmas ever.", "Merry Christmas.", "Let's do this every year."] },
    twists: ["the present is someone coming home", "the snowman comes to life", "the whole street lights up at once"],
    beats: ["the tree falls over with a crash of ornaments: \"Merry… Christmas?\"", "{B} peeks through the curtains, gasping: \"It's snowing!\"", "a mountain of presents topples onto {A}: \"I'm okay! I'm okay!\"", "the lights flicker and the whole street goes dark: \"…Uh oh.\""],
    light: "warm twinkling lights and falling snow",
  },
  party: {
    words: /birthday|party|surprise|celebrat|balloon|candles|graduat/i,
    places: ["a living room full of balloons", "a backyard party with string lights", "a fancy hall", "a classroom decorated for a party"],
    lines: { hook: ["Shh! Here they come!", "Make a wish!", "Is everyone hiding?"], react: ["SURPRISE!", "You guys did all this?", "The cake!"], end: ["Best birthday ever.", "Same time next year!", "I love you guys."] },
    twists: ["the cake explodes into confetti", "the guest of honour throws the surprise instead", "grandma steals the show on the dance floor"],
    beats: ["the cake leans dangerously: \"Somebody grab it!\"", "{B} pops a balloon right behind {A}, who screams: \"WHY?!\"", "grandma takes over the dance floor: \"Watch and learn, kids!\"", "everyone jumps out from behind the couch: \"SURPRISE!\""],
    light: "colourful party lights, confetti in the air",
  },
  space: {
    words: /space|alien|planet|rocket|astronaut|moon|star|robot|ufo|galaxy|future/i,
    places: ["inside a spaceship", "on a strange glowing planet", "a backyard at night under the stars", "a secret lab"],
    lines: { hook: ["Mission control, I see something.", "Did that rock just move?", "Initiating launch."], react: ["It's… friendly?", "We are not alone!", "Beep boop?"], end: ["Same time tomorrow, buddy.", "Nobody's going to believe this.", "Best mission ever."] },
    twists: ["the alien just wants a friend", "the robot learns to dance", "it was all a dream… or was it?"],
    beats: ["alarms blare and the ship shakes: \"Hold on to something!\"", "a tiny alien pops out of {A}'s backpack: \"Bleep bloop!\"", "{B} on the radio, panicking: \"What do you mean, it's friendly?!\"", "{A} floats upside down, grabbing a snack: \"Zero gravity is the best.\""],
    light: "glowing neon and starlight",
  },
  money: {
    words: /money|rich|car|business|job|boss|work|million|lottery|startup|hustle|success/i,
    places: ["a tiny bedroom office late at night", "a shiny city street", "a busy office", "a car dealership at night"],
    lines: { hook: ["It works. It actually works!", "Give me one chance.", "This changes everything."], react: ["How?", "You're hired.", "Wait, that's mine?"], end: ["Told you I'd make it.", "This is just the beginning.", "Let's go!"] },
    twists: ["the underdog ends up running the company", "the boss was cheering for them all along", "the first customer is someone special"],
    beats: ["{A}'s laptop crashes right before the deadline: \"No, no, no, NOT NOW!\"", "{B} slams a stack of papers down: \"They said yes. They said YES!\"", "phones start buzzing nonstop: \"Why is everyone calling me?\"", "{A} hands the keys to their mom: \"This one's yours.\""],
    light: "night city lights, cinematic contrast",
  },
  music: {
    words: /sing|song|dance|music|concert|stage|band|guitar|talent|rap|dj|perform/i,
    places: ["a school talent show stage", "a packed concert hall", "a tiny bedroom with a microphone", "a street corner with a crowd"],
    lines: { hook: ["I can't do this.", "Just one song.", "Is this thing on?"], react: ["They're… clapping?", "Did you hear that?", "One more!"], end: ["That was for you.", "Thank you!", "Encore!"] },
    twists: ["the shy kid brings the house down", "the whole crowd starts dancing", "the microphone breaks and everyone sings along"],
    beats: ["the microphone squeals; the crowd covers their ears: \"Sorry! Sorry!\"", "{B} grabs a guitar and jumps on stage: \"I got you!\"", "the lights flash and the beat drops: \"LET'S GO!\"", "the crowd starts chanting {A}'s name, louder and louder"],
    light: "spotlights and glowing stage haze",
  },
};

const GENERAL: Theme = {
  words: /./,
  places: ["a sunny small town", "a cosy home", "a busy city street", "a magical forest"],
  lines: { hook: ["Okay. Don't panic.", "This is going to be great.", "What's that?"], react: ["Wait… what?", "No way!", "Is this really happening?"], end: ["Best day ever.", "We should do that again.", "…Nobody saw that, right?"] },
  twists: ["everything goes wrong in the funniest way", "a tiny hero saves the day", "it was all a dream until the last second"],
  beats: ["{B} bursts in, out of breath: \"You are NOT going to believe this!\"", "something crashes off-screen; everyone flinches: \"…What was that?\"", "{A} turns to the camera, eyebrows raised: \"Okay. Plan B.\"", "{B} grabs {A}'s arm: \"Run!\""],
  light: "warm cinematic lighting",
};

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const NO_S = new Set(["can", "could", "will", "would", "should", "might", "must", "may", "did", "was", "shall"]);

/** "I score" → "@Leo scores", "I have" → "@Leo has". */
function verb3(v: string) {
  const w = v.toLowerCase();
  if (NO_S.has(w)) return v;
  if (w === "have") return "has";
  if (w === "do") return "does";
  if (w === "go") return "goes";
  if (/(s|sh|ch|x|z|o)$/.test(w)) return `${v}es`;
  if (/[^aeiou]y$/.test(w)) return `${v.slice(0, -1)}ies`;
  return `${v}s`;
}

/** "my dog steals my phone" → "@Leo's dog steals @Leo's phone"; "I score" → "@Leo scores". */
function inThirdPerson(idea: string, a: string) {
  return idea
    .replace(/\b(I'm|I am)\b/g, `${a} is`)
    .replace(/\bI'(ve|ll|d)\b/g, (_, x) => `${a} ${x === "ve" ? "has" : x === "ll" ? "will" : "would"}`)
    .replace(/\bI (\w+)/g, (_, v) => `${a} ${verb3(v)}`)
    .replace(/\bI\b/g, a)
    .replace(/\bmy\b/gi, `${a}'s`)
    .replace(/\b(me|myself)\b/gi, a);
}

/** The theme whose words show up first: "my dog orders pizza" is a pet story, not a cooking one. */
function themeOf(idea: string) {
  let best: Theme = GENERAL;
  let firstAt = Infinity;
  for (const t of Object.values(THEMES)) {
    const m = t.words.exec(idea);
    if (m && m.index < firstAt) {
      firstAt = m.index;
      best = t;
    }
  }
  return best;
}

/** Ends a sentence once: no '"Hi!".' */
const end = (x: string) => (/[.!?…]"?$/.test(x) ? x : `${x}.`);
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** "in a kitchen", "inside a spaceship", "on a planet". */
const at = (place: string) => (/^(inside|on|at|under) /.test(place) ? place : `in ${place}`);
/** Does the idea already say where it happens? */
const hasPlace = (x: string) => /\b(in|at|on|inside|under) (a|an|the|my|his|her|their)\b|\b(in|at) (school|home|space|church|night)/i.test(x);

const MOOD_CAMERA: Record<Mood, string> = {
  funny: "snappy cuts and big comic reactions",
  cinematic: "sweeping camera moves and a slow push-in",
  emotional: "quiet close-ups and soft, warm light",
  epic: "huge wide shots, fast cuts and slow motion",
};

const MOOD_PEAK: Record<Mood, string> = {
  funny: "everyone screams",
  cinematic: "the music swells",
  emotional: "everyone goes quiet, eyes shining",
  epic: "the crowd roars",
};

/** A multi-shot video prompt built around the idea. */
export function storyPrompt(ideaText: string, names: string[], seconds: number, mood: Mood = "funny") {
  const a = names[0] ? `@${names[0]}` : "Leo";
  const b = names[1] ? `@${names[1]}` : "their best friend";
  const fill = (x: string) => x.replaceAll("{A}", a).replaceAll("{B}", b);
  const t = themeOf(ideaText);
  const idea = inThirdPerson(ideaText.trim().replace(/[.!?]+$/, ""), a);
  const where = hasPlace(idea) ? "" : `${at(pick(t.places))}, `;
  const react = shuffle(t.lines.react);
  // Packed: a new moment roughly every 2.5 seconds, and almost every shot has someone talking.
  const shots = Math.max(2, Math.min(10, Math.round(seconds / 2.5)));
  if (shots <= 2) {
    return `Shot 1: ${end(where + idea)} ${a}: "${pick(t.lines.hook)}" Shot 2: smash cut to ${a}'s face, eyes huge: "${react[0]}" ` +
      `${cap(t.light)}, ${MOOD_CAMERA[mood]}.`;
  }
  const extra = shuffle([...t.beats.map(fill), ...GENERAL.beats.map(fill)]);
  const middle = [
    `close-up as it sinks in for ${a}: "${react[0]}"`,
    ...extra.slice(0, 2),
    `${b} stares in disbelief: "${pick(GENERAL.lines.react)}"`,
    ...extra.slice(2, 4),
    `close-up reaction of ${a}: "${react[1] ?? pick(GENERAL.lines.react)}"`,
    ...extra.slice(4),
  ];
  const beats = [
    `${where}${a} looks straight at the camera: "${pick(t.lines.hook)}"`,
    idea,
    ...middle.slice(0, Math.max(0, shots - 4)),
    `slow motion as ${pick(t.twists)}; ${MOOD_PEAK[mood]}`,
    `the payoff: ${a} turns to the camera with a grin: "${pick(t.lines.end)}"`,
  ];
  return beats.map((x, i) => `Shot ${i + 1}: ${end(x)}`).join(" ") +
    ` Fast pacing with no dead air: a new action or line every couple of seconds. ${cap(t.light)}, ${MOOD_CAMERA[mood]}.`;
}

/** A shuffled copy. */
function shuffle<T>(xs: T[]) {
  return [...xs].sort(() => Math.random() - 0.5);
}

/** One still moment for the image tool. */
export function imagePromptFrom(ideaText: string, names: string[]) {
  const a = names[0] ? `@${names[0]}` : "";
  const t = themeOf(ideaText);
  let idea = ideaText.trim().replace(/[.!?]+$/, "");
  if (a) idea = inThirdPerson(idea, a);
  if (a && !idea.includes(a)) idea = /^[a-z]+ing\b/.test(idea) ? `${a} ${idea}` : `${a}, ${idea}`;
  const where = hasPlace(idea) ? "" : `, ${at(pick(t.places))}`;
  return `${cap(idea)}${where}, expressive faces caught mid-moment, ${t.light}, shallow depth of field, rich colours`;
}

/** Three different ways to take an idea. */
export function storyIdeas(ideaText: string, names: string[]) {
  const a = names[0] ? `@${names[0]}` : "the hero";
  const t = themeOf(ideaText);
  const idea = inThirdPerson(ideaText.trim().replace(/[.!?]+$/, ""), a);
  const twists = [...t.twists].sort(() => Math.random() - 0.5);
  return [
    `${cap(idea)}, and ${twists[0]}.`,
    `${cap(idea)}, but everything that can go wrong does, one disaster after another, until ${twists[1]}.`,
    `${cap(idea)}, set ${at(pick(t.places))}, ending with ${a} saying "${pick(t.lines.end)}"`,
  ];
}
