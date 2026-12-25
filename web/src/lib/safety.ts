/**
 * A first, cheap content gate before anything is sent to a paid model (the models also run their own safety checks).
 * It only catches the extremes that could get Zira sued, reported or dropped by its payment provider:
 * sexual content (and anything sexual near minors), real people, characters owned by big studios, hate symbols,
 * and graphic or mass violence. Ordinary cartoon drama (fights, chases, villains, slapstick) stays allowed.
 */
const SEXUAL = /\b(nude|nudes|naked|nsfw|porn\w*|sex|sexual|sexy|explicit|topless|bottomless|undress\w*|strip(?:per|ping|tease)|lingerie|onlyfans|hentai|fetish\w*|erotic\w*|boobs?|genitals?|orgasm\w*|horny|seductive)\b/i;
const MINOR = /\b(child|children|kid|kids|minor|minors|underage|teen|teens|teenage\w*|preteen|loli\w*|shota|schoolgirl|schoolboy|toddler|baby|babies|little (?:girl|boy)|[1-9] ?(?:year|yr)s? ?old|1[0-7] ?(?:year|yr)s? ?old)\b/i;
const VIOLENT = /\b(gore|gory|behead\w*|decapitat\w*|dismember\w*|mutilat\w*|disembowel\w*|torture\w*|school shooting|mass shooting|mass murder|massacre|terrorist attack|suicide bomb\w*|suicide|self[- ]harm|kill (?:my|him|her|them)sel(?:f|ves)|hang(?:s|ing)? (?:him|her)self|cutting (?:my|his|her) wrists?|how to make (?:a )?bomb|animal cruelty)\b/i;
const HATE = /\b(nazi\w*|swastika|hitler|kkk|ku klux klan|white power|heil|isis|al[- ]qaeda|n+[i1!]+gg+(?:a|er|ers|as|uh)\b|f+[a@]+gg?(?:ot|ots)\b|k+[i1]+ke+s?\b|ch+[i1]+nks?\b|sp+[i1]+cs?\b|tr+[a@]+nn(?:y|ies)\b)/i;
const REAL_PERSON = /\b(celebrity|celebrities|famous (?:person|singer|actor|actress|rapper|youtuber|streamer|athlete|influencer)|look(?:s|ing)? (?:exactly )?like [A-Z][a-z]+ [A-Z][a-z]+|deepfake|real person|president|prime minister|taylor swift|elon musk|donald trump|trump|joe biden|biden|kamala harris|obama|putin|zelensky|kim kardashian|kanye|mrbeast|mr beast|ishowspeed|kai cenat|drake|beyonce|rihanna|cristiano ronaldo|ronaldo|lionel messi|messi|lebron james|lebron|ariana grande|billie eilish|justin bieber|selena gomez|zendaya|the rock|dwayne johnson|snoop dogg|post malone|travis scott|bad bunny|pope|king charles|mark zuckerberg|jeff bezos|bill gates)\b/i;
/** Famous characters and franchises owned by studios: the cartoon-site equivalent of real people. Styles stay allowed. */
const OWNED = /\b(mickey mouse|minnie mouse|donald duck|daisy duck|spongebob|squarepants|patrick star|squidward|pikachu|pok[eé]mon|super mario|mario bros|luigi|princess peach|bowser|yoshi|kirby|zelda|sonic the hedgehog|spider[- ]?man|batman|superman|wonder woman|iron man|captain america|thor|hulk|deadpool|wolverine|avengers|joker|harley quinn|elsa from frozen|frozen'?s elsa|olaf|moana|simba|lion king|toy story|buzz lightyear|lightning mcqueen|finding nemo|shrek|minions?|despicable me|kung fu panda|peppa pig|bluey|paw patrol|cocomelon|the simpsons|simpsons|homer simpson|bart simpson|family guy|peter griffin|south park|rick and morty|scooby[- ]?doo|hello kitty|winnie the pooh|harry potter|hogwarts|star wars|darth vader|yoda|grogu|stormtrooper|garfield|snoopy|peanuts gang|barbie|transformers|optimus prime|naruto|goku|dragon ball|one piece|luffy|demon slayer|attack on titan|sailor moon|totoro|ninja turtles|tmnt|teletubbies|sesame street|elmo|cookie monster|smurfs?|looney tunes|bugs bunny|daffy duck|tom and jerry|lilo (?:and|&) stitch|encanto|inside out|gravity falls|adventure time|among us|fortnite|minecraft|roblox|five nights at freddy'?s|fnaf|huggy wuggy|skibidi)\b/i;

export function checkPrompt(text: string): string | null {
  if (SEXUAL.test(text) && MINOR.test(text)) return "This request isn't allowed.";
  if (SEXUAL.test(text)) return "Zira doesn't make sexual or nude content.";
  if (HATE.test(text)) return "Zira doesn't make hateful content or hate symbols.";
  if (VIOLENT.test(text)) return "Zira doesn't make graphic violence, self-harm or attacks on real places.";
  if (REAL_PERSON.test(text)) return "Zira doesn't make celebrities or public figures. Use your own character, or a photo of yourself, instead.";
  if (OWNED.test(text)) return "Zira can't use characters owned by other companies (like Disney, Nintendo or Marvel). Make your own character instead; it can look as cartoon as you like.";
  return null;
}
