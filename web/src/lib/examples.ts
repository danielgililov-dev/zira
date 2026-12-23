/**
 * Example prompts for the "Example" button. {A} and {B} become the user's picked characters (@Name), or Leo and Mia.
 * Long ones read like the short cartoon stories that do well on TikTok and Reels: a hook, a few shots, dialogue in
 * quotes and a payoff. Short ones are a single moment.
 */

const VIDEO_SHORT = [
  `Close-up: {A} opens a pizza box, freezes, jaw dropping. "Who ate my pizza?!" Cut to the dog licking its lips.`,
  `{A} takes one sip of a smoothie, eyes go huge, and the cup shoots out a fountain of rainbow sprinkles. "Okay… that's new."`,
  `{A} tiptoes past a sleeping cat at night holding a cookie jar; the floor creaks, the cat opens one eye. "…This isn't what it looks like."`,
  `Slow-motion: {A} jumps off a diving board, does a perfect flip, and belly-flops. The whole pool cheers anyway.`,
  `{A} looks at a phone, gasps, and spins around to the camera: "Wait. School's cancelled?!" Confetti falls.`,
  `A tiny robot hands {A} a flower, blushes red and runs away. {A} smiles: "Cute."`,
  `{A} presses the elevator button, the doors open and it's full of penguins. They all stare. "…I'll take the stairs."`,
  `Grandma whispers "Don't tell your mum" and hands {A} a giant cookie. One bite, eyes go wide, and {A} starts dancing.`,
  `{A} blows out birthday candles; the cake shoots up like a rocket and explodes into frosting fireworks. Everyone is covered.`,
  `{A} lifts a mug that says "World's Best Chef", the handle snaps, coffee everywhere. Deadpan to camera: "Classic."`,
  `Close-up of {A} reading a text, slowly lowering the phone, then screaming into a pillow from pure happiness.`,
  `{A} finds a golden ticket inside a sandwich, holds it up to the light, and whispers "No way."`,
];

const VIDEO_LONG = [
  `Shot 1: in a bright kitchen, {A} proudly decorates a giant pink cake. "Too good?" Shot 2: extreme close-up of the piping bag, perfect swirl. "Chef!" Shot 3: {B} walks in and gasps with delight. Shot 4: the cake tips over in slow motion. Shot 5: wide shot of the kitchen covered in pink frosting, {A} standing in the middle with yellow gloves, blinking.`,
  `A busy pizza shop. Shot 1: {A}, the new worker, stares at a single pizza and a line of hungry kids. "Eight pieces… for twenty kids?" Shot 2: {A} grins and grabs a giant rolling pin. Shot 3: fast cuts of {A} stretching the dough across the whole counter. Shot 4: the kids' football team cheers as a pizza the size of a table lands in front of them. Shot 5: the grumpy boss slowly smiles. "Okay. You're hired."`,
  `Christmas at the mall. Shot 1: little {A} tells a mall Santa, "All I want is for my dad to come home for Christmas." Shot 2: Santa's face softens. Shot 3: outside in the snow, {A}'s dad stands holding a letter, hesitant. Shot 4: {A} turns around, sees him, and runs. Shot 5: a long warm hug under the Christmas tree lights while snow falls.`,
  `A fashion runway. Shot 1: a strict designer in sunglasses glares at {A}'s plain blue outfit. "That outfit? No." Shot 2: purple paint splashes on {A}'s cheek; close-up as {A} wipes it and smiles. "Wait, I've got an idea." Shot 3: quick cuts of {A} painting stars and butterflies onto the fabric. Shot 4: {A} walks out in a glowing galaxy outfit. Shot 5: the designer slowly lowers her sunglasses, jaw dropped.`,
  `Shot 1: late at night, {A} in a beanie stares at a laptop. "It works. It actually works!" Shot 2: close-up of {A}'s hands shaking over the keyboard. Shot 3: {A} calls {B}: "Our future just changed." Shot 4: {B}, in a hotel uniform, freezes. "How?" Shot 5: months later, {A} steps out of a shiny new car under city lights and grins at the camera.`,
  `A wedding in a glass hall. Shot 1: little {A} hugs a jar of sprinkles. "Mine!" Shot 2: the groom leans down: "Save me a spot, buddy." Shot 3: {A} climbs on a stool next to a five-tier cake. Shot 4: wide shot as {A} pours the whole jar over the cake, sprinkles raining down. Shot 5: the bride bursts out laughing and everyone cheers: "Happy birthday… I mean, wedding!"`,
  `Shot 1: {A} trains in the rain, kicking a ball against a wall, again and again. Shot 2: the coach shakes his head: "You're too small." Shot 3: match day, packed stadium, last minute, {A} gets the ball. Shot 4: slow motion as {A} dribbles past three defenders. Shot 5: goal! {A} knee-slides as the crowd roars and the coach throws his clipboard in the air.`,
  `Shot 1: {A} finds a tiny dragon hiding in the cereal box. "Uh… hi?" Shot 2: the dragon sneezes and toasts the cereal. Shot 3: {A} tastes it, eyes wide. "That's actually amazing." Shot 4: montage of them running a breakfast stand together, a long line of customers. Shot 5: Mom walks in, sees the dragon, and drops her coffee.`,
  `A school talent show. Shot 1: {A} peeks from behind the curtain, terrified. "I can't do this." Shot 2: {B} squeezes {A}'s hand: "Just sing like you do in the car." Shot 3: {A} steps on stage, the spotlight hits, silence. Shot 4: {A} starts singing and the whole room goes still. Shot 5: standing ovation; close-up of {B} crying and clapping in the front row.`,
  `Shot 1: {A} proudly shows {B} a homemade robot. "Meet Bolt, he cleans my room." Shot 2: Bolt beeps and starts tidying at super speed. Shot 3: things get out of hand: Bolt cleans the dog, the sofa, the ceiling. Shot 4: {B} hides behind the door as socks fly past. Shot 5: the room is spotless; Bolt hands {A} a sign: "YOUR TURN."`,
  `Shot 1: Grandma hands {A} an old, dusty map. "Your grandpa never found it." Shot 2: {A} and the dog dig in the garden at sunset. Shot 3: the shovel hits a wooden box. Shot 4: close-up as {A} opens it: old photos and a letter. Shot 5: {A} reads it aloud, voice shaking: "To whoever finds this: you were the treasure." Grandma smiles from the porch, tears in her eyes.`,
  `First day at a new school. Shot 1: {A} walks into a loud cafeteria holding a tray, every seat taken. Shot 2: close-up of {A}'s worried face. Shot 3: a table of kids waves {A} over: "Sit with us!" Shot 4: they all burst out laughing at a joke. Shot 5: end of the day, the group walks out together into the sunset.`,
  `Shot 1: {A} the barista spills coffee on a stranger's laptop. "Oh no, oh no, I'm so sorry!" Shot 2: the stranger, {B}, stares at the screen… it still works. Shot 3: they both laugh nervously. Shot 4: quick cuts of them talking for hours as the café empties. Shot 5: a year later, {B} hands {A} a coffee cup with "Marry me?" written on it.`,
  `Shot 1: in a spaceship, {A} the astronaut floats to the window. "Mission control, I see something." Shot 2: a giant friendly space whale glides past the stars. Shot 3: the whale winks. Shot 4: {A} waves back, laughing. Shot 5: mission control, very confused: "Say again?"`,
  `Shot 1: {A} hides a bad test as Mom walks in. "How was school?" Shot 2: close-up, sweating: "Great! Super great." Shot 3: the paper slips and floats to the floor. Shot 4: slow push-in on Mom reading it. Shot 5: she smiles, sits next to {A} and opens the book: "Let's do it together."`,
  `A tiny café on a rainy night. Shot 1: an old man feeds a stray kitten from his plate. Shot 2: {A}, the waiter, watches from the counter. Shot 3: next morning the old man finds a little bed by his table with a sign: "Reserved for you two." Shot 4: close-up of his face, eyes filling with happy tears. Shot 5: the kitten curls up in his lap.`,
];

const IMAGE = [
  `{A} blowing out candles on a huge birthday cake at a surprise party, friends cheering, warm string lights`,
  `{A} leaning on a glossy red sports car on a sunny coastal road, palm trees, golden hour`,
  `{A} recording a podcast in a cosy studio, neon sign on the wall, big microphone, laughing`,
  `A tiny dragon chef flipping pancakes in a busy diner kitchen, steam and morning light`,
  `{A} in a space suit floating inside a spaceship, Earth glowing through the window, holding a sandwich`,
  `{A} asleep on a pile of homework at a desk, a cat sitting on the open book, lamp light at night`,
  `{A} holding a trophy on a muddy football pitch in the rain, teammates jumping in celebration`,
  `{A} and grandma baking cookies, flour everywhere, both laughing, cosy kitchen, afternoon sun`,
  `{A} on a skateboard mid-jump over a city fountain, pigeons scattering, bright summer day`,
  `{A} in a hoodie gaming at night, RGB lights, three energy drinks, intense focus`,
  `{A} walking a runway in a glowing galaxy outfit, photographers' flashes, dramatic spotlight`,
  `{A} camping under a starry sky, toasting marshmallows, a fox peeking from the trees`,
  `{A} as a superhero in a homemade cape on a rooftop at sunset, city skyline behind`,
  `{A} at a ramen stall in a rainy neon street, steam rising, chopsticks mid-slurp`,
  `{A} surprised by a puppy popping out of a gift box, Christmas tree lights in the background`,
  `{A} as a pirate captain on a ship deck in a storm, waves crashing, holding a map`,
  `{A} in a cap and gown throwing the hat in the air, confetti, proud family cheering`,
  `{A} reading a giant glowing book in an enchanted library, floating candles`,
];

/** Fills in the names: the user's characters as @mentions, else two default names. */
function fill(text: string, names: string[]) {
  const a = names[0] ? `@${names[0]}` : "Leo";
  const b = names[1] ? `@${names[1]}` : "Mia";
  return text.replaceAll("{A}", a).replaceAll("{B}", b);
}

/** All the examples for this tool, filled in. Longer videos get the multi-shot stories. */
export function exampleList(kind: "image" | "video", names: string[], seconds = 10): string[] {
  const pool = kind === "image" ? IMAGE : seconds <= 8 ? VIDEO_SHORT : seconds <= 12 ? [...VIDEO_SHORT, ...VIDEO_LONG] : VIDEO_LONG;
  return pool.map((t) => fill(t, names));
}
