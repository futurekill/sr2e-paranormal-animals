// Generate PAE critter actors (type "npc", race "critter") into packs-src/pae-critters.
// Stats transcribed from the Paranormal Animals of Europe stat blocks (FASA 7112);
// read the page renders in _work/ — never trust OCR for numbers. Run after editing
// CRITTERS: `node tools/gen-critters.mjs && npm run build-packs && npm run validate`.
import { writeFileSync, mkdirSync, existsSync} from "node:fs";
import crypto from "node:crypto";

// ── Portrait paths ───────────────────────────────────────────────────────────
// The generator MUST derive these itself. It rewrites packs-src wholesale, so
// hardcoding a placeholder here means every re-run silently un-wires whatever
// set-portraits.mjs had wired — the JSON stays valid, the packs still build, and
// the only symptom is default icons in Foundry. That exact failure cost
// sr2e-rigger-black-book all 69 of its vehicle portraits between 0.4.0 and 0.5.0,
// and nobody noticed until a vehicle was needed at the table.
//
// The slug rule is set-portraits.mjs's, kept identical on purpose: two rules that
// drift is the same bug wearing a different hat.
const PLACEHOLDER = "icons/svg/pawprint.svg";
const ART_DIR = "assets/creature_portraits";
const PREFIX = "modules/sr2e-paranormal-animals";

/** "Wild Hunt — Huntsman" → "wild-hunt-huntsman" ; "Nimue's Salamander" → "nimues-salamander" */
const slugify = (name) => name
  .toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/['\u2019]/g, "")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

// A Set, because portraitFor() is called twice per critter (portrait + token
// texture) and a list would report every name twice.
const missingArt = new Set();
function portraitFor(name) {
  const rel = `${ART_DIR}/${slugify(name)}.webp`;
  if (existsSync(rel)) return `${PREFIX}/${rel}`;
  missingArt.add(name);
  return PLACEHOLDER;
}

const DIR = "packs-src/pae-critters";
mkdirSync(DIR, { recursive: true });
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 16);
const STATS = { coreVersion: "13.351", systemId: "sr2e", systemVersion: "0.24.0",
  createdTime: 1700000000000, modifiedTime: 1700000000000, lastModifiedBy: null,
  compendiumSource: null, duplicateSource: null, exportSource: null };
const attr = (v) => ({ base: v, mod: 0, value: v, racial: 0 });

/**
 * Compact critter record → full npc actor.
 * Fields: name, b,q,s,c,i,w (attributes), e (Essence), r (Reaction), initDice,
 * attacks, powers, weak(nesses), desc, habitat, range, page, moveMult (run = q×mult),
 * magic (magic rating, 0 = mundane), armor (B=I). threatRating = mean attribute.
 */
function critter(x) {
  const id = sha("pae-critter:" + x.name);
  const tr = Math.max(1, Math.round((x.b + x.q + x.s + x.c + x.i + x.w) / 6));
  const bio =
    `<p>${x.desc}</p>` +
    (x.powers ? `<p><strong>Powers:</strong> ${x.powers}</p>` : "") +
    (x.weak && x.weak !== "None" ? `<p><strong>Weaknesses:</strong> ${x.weak}</p>` : "") +
    `<p><em>Attacks: ${x.attacks}.` +
    (x.habitat ? ` Habitat: ${x.habitat}.` : "") +
    (x.range ? ` Range: ${x.range}.` : "") +
    (x.notes ? ` ${x.notes}` : "") +
    ` PAE p.${x.page}.</em></p>`;
  return {
    _id: id, name: x.name, type: "npc", img: portraitFor(x.name),
    system: {
      biography: bio, race: "critter", professionalRating: 0,
      body: attr(x.b), quickness: attr(x.q), strength: attr(x.s),
      charisma: attr(x.c), intelligence: attr(x.i), willpower: attr(x.w),
      essence: { value: x.e, max: x.e },
      magic: { value: x.magic || 0, max: x.magic || 0, tradition: "none", type: x.magic ? "critter" : "none", totem: "" },
      // NPCData derives Reaction = ⌊(Q + I) ÷ 2⌋ + mod (attributes floored at 1), so mod lands it on the printed value.
      reaction: { base: 0, mod: x.r - Math.floor((Math.max(1, x.q) + Math.max(1, x.i)) / 2), value: x.r },
      conditionMonitor: { physical: { value: 0, max: 10, overflow: 0 }, stun: { value: 0, max: 10, overflow: 0 }, overflow: 0 },
      armor: { ballistic: x.armor || 0, impact: x.armor || 0 },
      dicePools: { combat: { value: 0, max: 0, bonus: 0 }, magic: { value: 0, max: 0, bonus: 0 } },
      initiative: { base: x.r, dice: x.initDice || 1, mod: 0, value: x.r },
      threatRating: tr,
      movement: { walk: x.q, run: x.q * (x.moveMult || 3) },
      // Alternate printed forms (sr2e ≥ 0.125.0 NPC forms); the actor's own block is the printed default.
      ...(x.forms ? { forms: x.forms.map(f => ({ img: "", charisma: x.c, intelligence: x.i, willpower: x.w,
        reactionMod: x.r - Math.floor((f.quickness + x.i) / 2), initiativeDice: x.initDice || 1, ballistic: 0, impact: 0, ...f })), activeForm: "" } : {})
    },
    items: [], effects: [], folder: null, sort: 0, flags: {}, _stats: STATS,
    prototypeToken: {
      name: x.name, displayName: 0, actorLink: false, width: 1, height: 1, lockRotation: true,
      texture: { src: portraitFor(x.name), anchorX: 0.5, anchorY: 0.5, offsetX: 0, offsetY: 0, fit: "contain", scaleX: 1, scaleY: 1, rotation: 0, tint: "#ffffff" },
      disposition: -1
    },
    ownership: { default: 0 }, _key: `!actors!${id}`
  };
}

// ── CRITTER DATA (alphabetical; appended batch by batch) ───────────────────────
const CRITTERS = [
  // Batch 1 — A (book p.9–13). Body "N/A" = Body N + Hardened Armor A; Quickness
  // "N×M" = Q N, ground move ×M; Intelligence "N/M" → use N, dual noted in notes.
  {
    name: "Abrams Lobster", page: 9,
    b: 5, armor: 3, q: 3, moveMult: 4, s: 5, c: 1, i: 1, w: 4, e: 6, r: 3,
    attacks: "5S, Reach +1 (gripping claw)",
    powers: "Enhanced Senses (Sonar), Hardened Armor, Immunity to Poisons",
    weak: "None",
    desc: "A giant Awakened lobster (Homarus immanis) thriving in the PCB-enriched coastal waters of the North Sea. Grips prey in its claws and crushes it.",
    habitat: "Shallow coastal regions, seabeds, estuaries",
    range: "Coastlines of the North Sea, Scandinavia",
    notes: "Gripping claw: a victim makes a Quickness (4) Test to break free; the grip's Damage Code rises +1 each Combat Turn. Book stats: Body 5/3 (Hardened Armor 3), Intelligence 1/4."
  },
  {
    name: "Afanc", page: 11,
    b: 10, armor: 4, q: 4, moveMult: 4, s: 8, c: 1, i: 2, w: 4, e: 6, r: 3,
    attacks: "10S (gripping bite)",
    powers: "Engulf, Enhanced Physical Attributes (Strength, 3×/day for [Essence]D6 turns), Enhanced Senses (Low-Light Vision, Smell), Hardened Armor, Search",
    weak: "None",
    desc: "A crocodile-like dracoform (Crocodylus cymri) with a flat beaver-like tail, roughly 3 m plus a 1.5 m tail and ~375 kg of green-brown muscle. It digs, lives semi-socially, and ambushes large prey — sheep, cattle, even people — from the water.",
    habitat: "Rivers and estuaries",
    range: "Wales and scattered parts of Europe",
    notes: "Gripping bite: opposed Strength tests to escape; the grip's Power rises +1 each Combat Turn. Swimming Quickness multiplier 4. Book stats: Body 10/4 (Hardened Armor 4), Intelligence 2/4."
  },
  {
    name: "Aitvaras", page: 13,
    b: 4, q: 6, s: 3, c: 5, i: 6, w: 5, e: 6, r: 6, initDice: 3, moveMult: 3,
    attacks: "6L, Reach −1",
    powers: "Animal Control (Special), Concealment (Personal), Empathy (LOS), Immunity to Normal Weapons, Magical Resistance, Venom",
    weak: "None",
    desc: "A small dracoform — a flying serpent (Alutsewerpens lithuania) of Baltic folklore. Said to guard and protect its lair; extremely dangerous if cornered or threatened.",
    habitat: "Hills, forest and woodlands, grasslands",
    range: "Lithuania, Latvia, Estonia, Byelorussia",
    notes: "Flying Quickness multiplier is 7 (ground ×3); 3D6 Initiative dice."
  },

  // Batch 2 — B (book p.15–23). Init dice: R "N" = 1D6, "N*" = 2D6, "N**" = 3D6.
  {
    name: "Bayard", page: 15,
    b: 10, q: 5, moveMult: 8, s: 8, c: 3, i: 3, w: 4, e: 6, r: 5, initDice: 2,
    attacks: "7S, Reach +1 (hooves)",
    powers: "Animal Control (Equines), Empathy (LOS), Enhanced Movement, Mist Form (adults only), Noxious Breath, Sonic Projection (stallions only)",
    weak: "None",
    desc: "A large magical horse (Equus maximus) that can painfully dissolve into mist. Prized by horseflesh merchants; peaceful and benign unless abused.",
    habitat: "Grassy plains, low hills",
    range: "France, fringes of Franconia and northern Italy",
    notes: "Flying Quickness multiplier in mist form is 7; 2D6 Initiative dice. Book Intelligence 3/5."
  },
  {
    name: "Bean Sidhe", page: 17,
    b: 5, q: 5, s: 2, c: 3, i: 3, w: 7, e: 6, r: 5,
    attacks: "Special (Essence Drain, Paralyzing Howl)",
    powers: "Alienation (Zone ×2), Cold Aura (Personal), Compulsion (Zone ×2), Essence Drain (Temporary), Immunity to Age, Immunity to Cold, Immunity to Normal Weapons, Immunity to Pathogens, Immunity to Poisons, Magic Sense, Manifestation, Paralyzing Howl (Zone ×2), Psychokinesis, Regeneration, Sonic Projection; some also Confusion (Zone ×2), Darkness, Magic Resistance",
    weak: "Allergy (Silver, Extreme)",
    desc: "The Celtic banshee (Spectris lamentaris) — a wailing death-spirit attached to a clan. Distinct from (and far more elaborate than) the system's generic Banshee. Dual-natured; at least one Tir Nan Og bean sidhe also casts manipulation spells.",
    habitat: "Celtic wild lands",
    range: "Scotland and Tir Nan Og",
    notes: "Dual-natured (astrally active). Essence listed 6(A)."
  },
  {
    name: "Blackberry Cat", page: 19,
    b: 2, q: 5, moveMult: 5, s: 2, c: 3, i: 3, w: 5, e: 6, r: 6, initDice: 3,
    attacks: "6L, Reach −1 (claws)",
    powers: "Accident (LOS), Adaptive Coloration, Blindness (LOS), Compulsion (LOS), Darkness, Desire Reflection (LOS), Enhanced Movement, Enhanced Reactions (for [Essence]D6 turns, 1D6 times/day), Enhanced Senses (Low-Light Vision), Hypnotic Howl (miaow, Zone ×2), Illusion (LOS)",
    weak: "Catnip (acts as a powerful intoxicant — see book)",
    desc: "A small, sly Awakened black cat (Felis nigra) that holds strong territorial ideas and toys with intruders using its mind-affecting powers. Sometimes kept as a (dangerous) pet.",
    habitat: "Woodland, heaths, rocky hills, fringes of urban areas",
    range: "Throughout Europe, especially the U.K. and east-central Europe",
    notes: "3D6 Initiative dice. Book Intelligence 3/8."
  },
  {
    name: "Brocken Bow", page: 21,
    b: 5, q: 5, s: 5, c: 2, i: 2, w: 5, e: 7, r: 6,
    attacks: "Special (Essence Drain, Paralyzing Touch)",
    powers: "Alienation (Zone ×2), Cold Aura (Personal), Darkness, Essence Drain (Permanent and Temporary), Fear (Zone ×2), Immunity to Age, Immunity to Cold, Immunity to Normal Weapons, Immunity to Pathogens, Immunity to Poisons, Manifestation, Movement, Paralyzing Touch",
    weak: "Allergy (Sunlight, Severe), Essence Loss (1 point per 10 years), Vulnerability (Fire)",
    desc: "The vengeful spirit of a woman burned in the witch trials (no accepted taxonomy). All Brocken bows have Essence Drain; roll 1D6 per other listed power — on a 1 that individual lacks it.",
    habitat: "Hills and mountains, wild lands",
    range: "Southeastern France, Germany (Franconia, Rhineland, Saxony)",
    notes: "Dual-natured; Essence listed 7(A). Book Charisma 2/6. Cold Aura can be extended to one victim within Essence×D6 metres as a Complex Action."
  },
  {
    name: "Bulldog Stoat", page: 23,
    b: 2, q: 4, moveMult: 5, s: 3, c: 1, i: 2, w: 6, e: 6, r: 4, initDice: 2,
    attacks: "6L (latches onto the wound)",
    powers: "Concealment (Personal), Enhanced Physical Attributes (Quickness, 2×/day for [Essence]D6 turns), Immunity to Pathogens, Immunity to Poisons",
    weak: "None",
    desc: "A vicious little Awakened stoat (Mustela stalini) used as a security animal. On a damaging bite it fastens to the wound, dealing escalating damage (7L, 8L, 9L…) on action 3 + 1D6 turns until killed or sated with blood.",
    habitat: "Woodland, hedgerows, grassland, rough grassland, moors",
    range: "Northern Europe, most common in Eastern Europe",
    notes: "2D6 Initiative dice. Armor protects against the latched-on damage. Book Intelligence 2/4."
  },

  // Batch 3 — B/C (book p.25–33).
  {
    name: "Burrowing Beaver", page: 25,
    b: 3, q: 4, moveMult: 4, s: 3, c: 1, i: 2, w: 2, e: 6, r: 4,
    attacks: "4M, Reach −1",
    powers: "Concealment (Personal), Enhanced Movement, Enhanced Senses (Improved Smell, Sonar)",
    weak: "None",
    desc: "A large Awakened beaver (Castor efforderis) that digs extensive tunnels and collapses them on intruders. Russian specimens are twice the size and ferocious enough to kill a bear one-on-one.",
    habitat: "In and around rivers and lakes, in wooded country",
    range: "Norway, Sweden, the Rhône and Elbe valleys in Germany (very rare), central Russia",
    notes: "The Quickness multiplier applies to both running and swimming. Book Intelligence 2/4."
  },
  {
    name: "Centaur", page: 27,
    b: 10, q: 4, moveMult: 5, s: 7, c: 1, i: 3, w: 3, e: 6, r: 4, initDice: 2,
    attacks: "6S, Reach +1",
    powers: "Enhanced Senses (Low-Light Vision, Thermographic Vision), Magic Sense, Search",
    weak: "None",
    desc: "A horse-bodied Awakened creature (Equus sagittarius); some are seen armed with polearms and armour near draco lairs.",
    habitat: "Grasslands, moors, woodland, low-lying hills",
    range: "Greece, Macedonia, southern Albania",
    notes: "2D6 Initiative dice. Book Intelligence 3/5."
  },
  {
    name: "Cerberus Hound", page: 29,
    b: 6, q: 4, moveMult: 5, s: 6, c: 1, i: 2, w: 4, e: 6, r: 5, initDice: 3,
    attacks: "8M (three heads — up to 3 bites in one Complex Action, same target)",
    powers: "Concealment (Personal), Corrosive Saliva, Enhanced Physical Attributes (Strength, 3×/day for [Essence]D6 turns), Enhanced Movement, Enhanced Reactions (3×/day for [Essence]D6 turns), Enhanced Senses (Improved Hearing & Smell, Low-Light Vision, Thermographic Vision), Immunity to Cold, Immunity to Fire",
    weak: "None",
    desc: "A three-headed Awakened dog (Canis cerberi), impossible to surprise and often magically active. Blow off one head and it keeps coming.",
    habitat: "Rocky hills, plateaux, mountains, barren land",
    range: "Greece, western Bulgaria, southern Balkan states",
    notes: "3D6 Initiative dice. Book Intelligence 2/6."
  },
  {
    name: "Corps Cadavre", page: 31,
    b: 2, q: 1, moveMult: 2, s: 2, c: 1, i: 1, w: 6, e: 0, r: 1,
    attacks: "Humanoid (uses whatever weapon it is given)",
    powers: "Immunity to Pathogens, Immunity to Poisons, Immunity to all mana spells and similar powers (empathy, hypnotic song, illusion, etc.)",
    weak: "Allergy (Sunlight, Severe)",
    desc: "A zombie — an animated corpse conditioned for simple labour or security. It never tires and feels no pain, but is slow and only semi-intelligent.",
    habitat: "No natural habitat",
    range: "Observed in southern France, northeastern Spain",
    notes: "Body and Strength are the original body's, −1 (minimum 1) — set them to match the corpse. Essence 0; takes no wound modifiers and ignores damage until a Deadly wound incapacitates it."
  },
  {
    name: "Crested Barbarian", page: 33,
    b: 5, q: 4, moveMult: 4, s: 4, c: 1, i: 2, w: 2, e: 6, r: 3,
    attacks: "4M",
    powers: "Enhanced Physical Attributes (Strength, 1×/day for [Essence+2]D6 turns), Enhanced Senses (Improved Smell, Low-Light Vision), Fear (LOS), Pestilence (roll 2D6; on a 6 the individual has this power)",
    weak: "None",
    desc: "An Awakened macaque (Macaca cristatus) with a vicious temperament; some carry a horrible plague virus (Pestilence). Several escaped the Cordoba labs in 2051.",
    habitat: "Hills, barren lands, low mountain slopes",
    range: "Predominantly Spain; also southern Portugal, Gibraltar, southeast France, northwest Italy",
    notes: "Book Intelligence 2/3."
  },

  // Batch 4 — D/E/F (book p.35–43).
  {
    name: "Dakkaryne", page: 35,
    b: 2, q: 4, moveMult: 4, s: 3, c: 1, i: 2, w: 2, e: 6, r: 4, initDice: 2,
    attacks: "6L, Reach −1",
    powers: "Alienation (Zone ×3), Corrosive Saliva, Corrosive Secretions, Engulf, Immunity to Pathogens, Immunity to Poisons, Search",
    weak: "Dietary Requirement (Dioxins, trace only)",
    desc: "A corrosive Awakened otter (Lutra ederis) of polluted waters, dissolving prey in acidic secretions. The old ones may possess shamanic talents.",
    habitat: "Polluted acidic rivers, lakes, canals (not sea water)",
    range: "Widespread throughout Europe",
    notes: "Swimming Quickness multiplier 5. 2D6 Initiative dice. Book Intelligence 2/4."
  },
  {
    name: "Dog Asp", page: 37,
    b: 1, q: 4, moveMult: 1, s: 1, c: 1, i: 2, w: 2, e: 6, r: 3, initDice: 2,
    attacks: "3L, Reach −1 (venomous bite)",
    powers: "Concealment (Personal), Enhanced Senses (Thermographic Vision), Mimicry (Special), Venom",
    weak: "None",
    desc: "A slow-moving venomous Awakened viper (Vipera pseudocanis aspis) that nests and ambushes lone wanderers. Its mimicry can act as a hypnotic song with a slight change of tone.",
    habitat: "Very varied, mountains to coast; prefers grasslands",
    range: "France and Italy, northern Spain; especially the Alps and Pyrenees",
    notes: "2D6 Initiative dice. Book Intelligence 2/4."
  },
  {
    name: "Each-Uisge", page: 39,
    b: 10, armor: 1, q: 4, moveMult: 6, s: 8, c: 1, i: 2, w: 3, e: 6, r: 4, initDice: 3,
    attacks: "6S, Reach −1",
    powers: "Compulsion (LOS), Engulf, Enhanced Movement, Enhanced Senses (Low-Light Vision, Sonar)",
    weak: "Dietary Requirements (Human/Metahuman Flesh)",
    desc: "A man-eating water-horse of Scottish legend: it lures riders, then its highly adhesive skin traps them as it drags them under to drown and devour.",
    habitat: "Freshwater rivers, lochs, lakes, estuaries and fjords (seawater-tolerant)",
    range: "Rare throughout northern Europe, especially Scotland and Tir Nan Og",
    notes: "Anyone touching it makes a Strength Test (TN = its Essence) to free the affected body part or weapon. Swimming Quickness multiplier 5. 3D6 Initiative dice. Book Body 10/1 (Hardened Armor 1), Intelligence 2/4."
  },
  {
    name: "European Gargoyle", page: 41,
    b: 10, armor: 7, q: 5, moveMult: 3, s: 8, c: 1, i: 2, w: 5, e: 6, r: 4, initDice: 2,
    attacks: "11S",
    powers: "Concealment (Personal), Enhanced Physical Attributes (Strength, 1×/day for [Essence]D6 Combat Turns), Hardened Armor, Noxious Breath",
    weak: "Allergy (Sunlight, Nuisance), Vulnerability (Iron)",
    desc: "A stone-skinned winged gargoyle (Gargoyle saxsexus) that perches on tall derelict buildings. More dangerous the more it is injured.",
    habitat: "Tall buildings, usually derelict",
    range: "Rare throughout Europe; more common in Tir Nan Og and urban Germany",
    notes: "Flying Quickness multiplier is 4. 2D6 Initiative dice. Book Body 10/7 (Hardened Armor 7), Intelligence 2/5."
  },
  {
    name: "Fenrir Wolf", page: 43,
    b: 10, q: 5, moveMult: 4, s: 9, c: 1, i: 2, w: 5, e: 5, r: 4, initDice: 2,
    attacks: "10S (bite)",
    powers: "Enhanced Physical Attributes (Strength, 2×/day for [Essence]2D6 turns), Enhanced Senses (Improved Hearing & Smell, Low-Light Vision), Fear (Zone ×3), Magical Resistance",
    weak: "None",
    desc: "A giant Norse wolf (Canis lupus aesir) of legend — fearsome, magically resistant, and most dangerous when wounded.",
    habitat: "Forests and heavy woodlands",
    range: "Scandinavia, far eastern Europe, Germany (very rare)",
    notes: "2D6 Initiative dice. Book Intelligence 2/5."
  },

  // Batch 5 — F/G (book p.45–51).
  {
    name: "Flame Jackal", page: 45,
    b: 3, q: 4, moveMult: 3, s: 3, c: 1, i: 2, w: 2, e: 6, r: 4,
    attacks: "5L (bite)",
    powers: "Flame Projection (special — see notes), Immunity to Fire",
    weak: "None",
    desc: "A jackal (Canis igni) that projects fire, gaining the ability at maturity. It uses decoy strategies rather than its flames to keep predators from its young.",
    habitat: "Steppe, scrub, low hills, outskirts of urban areas",
    range: "Greece, Spain, Balkan states (rare)",
    notes: "Can project an aura of flame around itself to a distance of (Essence ÷ 2) metres; neither its own flames nor another flame jackal's harm it. Book Intelligence 2/4."
  },
  {
    name: "Fomorian", page: 47,
    b: 10, armor: 3, q: 4, moveMult: 2, s: 11, c: 1, i: 3, w: 4, e: 5, r: 4,
    attacks: "9D, Reach +1",
    powers: "Corrosive Secretions, Enhanced Physical Attributes (Strength, 3×/day, increased by [Essence÷2] for [Essence]D6 turns), Enhanced Senses (Thermographic Vision), Magical Resistance",
    weak: "Allergy (Air Pollution, Severe), Allergy (Sunlight, Nuisance)",
    desc: "A savage giant of Irish myth (Homo foeditas) — a hulking, corrosive bog-dweller, often confused with trolls and the dzoo-noo-qua.",
    habitat: "Marshes, peat bogs, woodland, forest",
    range: "Tir Nan Og",
    notes: "Book Body 10/3 (Hardened Armor 3)."
  },
  {
    name: "Foulmart", page: 49,
    b: 1, q: 5, moveMult: 4, s: 1, c: 1, i: 2, w: 3, e: 6, r: 4, initDice: 3,
    attacks: "4L, Reach −1 (bite)",
    powers: "Concealment (Personal), Spraying (Special, ¼ normal range)",
    weak: "None",
    desc: "An Awakened polecat (Mustela putorius magnus) whose foul musk spray is harvested as an antipersonnel deterrent. The reek lingers for weeks and makes skin peel.",
    habitat: "Woodland, riverbanks, urban fringes",
    range: "Throughout Europe",
    notes: "3D6 Initiative dice. The spray also blinds both natural and cyber eyes. Book Intelligence 2/4."
  },
  {
    name: "Ghede Fly", page: 51,
    b: 1, armor: 1, q: 7, moveMult: 2, s: 1, c: 1, i: 1, w: 4, e: 6, r: 5, initDice: 2,
    attacks: "2L female / 4L male, Reach −2",
    powers: "Males: Confusion (Zone ×2), Darkness, Enhanced Senses (Improved Smell, Sonar, Thermographic Vision), Immunity to Pathogens, Magic Sense, Search. Females: Essence Drain (Temporary), Immunity to Pathogens, Pestilence (roll 1D6; on a 6 the individual has it)",
    weak: "Dietary Requirement (Human/metahuman blood, females only)",
    desc: "A giant Awakened biting fly (Culex pestilans). Females drain blood and Essence and carry a cyclical VITAS-related disease; males attack with mandibles.",
    habitat: "Marshes, swamps, heavily polluted and slow-moving freshwater",
    range: "Throughout southern Europe",
    notes: "Flying Quickness multiplier 5. 2D6 Initiative dice. Females temporarily drain 1 Essence per wound; the drained point boosts that female's Body for [Essence]D6 turns. Book Body 1/1, Intelligence 1/5."
  },

  // Batch 6 — G/H/I (book p.53–63).
  {
    name: "Goblin", page: 53,
    b: 5, q: 4, moveMult: 2, s: 6, c: 1, i: 1, w: 5, e: 6, r: 4, initDice: 2,
    attacks: "Humanoid (uses weapons)",
    powers: "Enhanced Senses (Improved Smell & Taste), Essence Drain (Permanent), Fire Resistance",
    weak: "Allergy (Sunlight, Mild), Vulnerability (Iron)",
    desc: "A goblinized being (Homo bestius) created by a goblin-inducing HMHVV strain, spread directly from individual to individual. Drains Essence permanently.",
    habitat: "Underground areas, urban or rural",
    range: "Throughout Europe, predominantly Great Britain and northern Europe, near dwarf populations",
    notes: "2D6 Initiative dice. Book Intelligence 1/5."
  },
  {
    name: "Golden Boar", page: 55,
    b: 6, armor: 1, q: 4, moveMult: 5, s: 8, c: 1, i: 2, w: 6, e: 6, r: 4, initDice: 2,
    attacks: "6M (tusks)",
    powers: "Concealment (Personal), Enhanced Physical Attributes (Quickness, 1×/day for [Essence]D6 turns), Magical Resistance, Regeneration",
    weak: "None",
    desc: "An Awakened boar (Sus aureus) with golden tusks prized for enchanting — each male tusk is a unit of virgin telesma (two make a magical dagger).",
    habitat: "Heavy woodland, forest",
    range: "Scandinavia, northeastern Russia",
    notes: "2D6 Initiative dice. A male tusk counts as 1 unit of enchanting material and lowers enchanting target numbers by 1 (Grimoire II). Book Body 6/1, Intelligence 2/5."
  },
  {
    name: "Gorgon", page: 57,
    b: 11, armor: 2, q: 4, moveMult: 4, s: 10, c: 1, i: 2, w: 4, e: 6, r: 4,
    attacks: "8D, Reach +1",
    powers: "Electrical Projection, Noxious Breath, Paralyzing Touch, Petrification, Petrifying Gaze, Venom, Weather Control",
    weak: "Dietary Requirement (heavy petroleum oils)",
    desc: "A petrifying sea-dragon (Draco odiosus fabulosus). It walks up to a victim, petrifies them with its gaze, and pulls the head clean off.",
    habitat: "Coastal waters",
    range: "Mediterranean and Black seas",
    notes: "Swimming Quickness multiplier 5. Book Body 11/2, Intelligence 2/4."
  },
  {
    name: "Grandfather Elk", page: 59,
    b: 9, q: 4, moveMult: 5, s: 7, c: 3, i: 3, w: 6, e: 6, r: 5,
    attacks: "8S, Reach +1 (antlers)",
    powers: "Animal Control (Elk, other deer), Dismissal (LOS), Empathy (LOS), Enhanced Senses (Thermographic Vision), Immunity to Age, Magical Guard, Magical Resistance",
    weak: "None",
    desc: "A nearly-immortal, wise Awakened elk (Alces alces vetustus) — a gentle protector of its herd, with one deadly enemy in the fenrir wolf.",
    habitat: "Marshland, woodland",
    range: "Scandinavia (except Denmark), northwest and western Russia, northern Estonia",
    notes: "The Quickness multiplier applies to both running and swimming. Book Intelligence 3/6."
  },
  {
    name: "Hydra Wyrm", page: 61,
    b: 12, armor: 2, q: 3, moveMult: 4, s: 9, c: 1, i: 1, w: 3, e: 6, r: 4,
    attacks: "10M, Reach +2 (multiple heads)",
    powers: "None",
    weak: "None",
    desc: "A multi-headed aquatic wyrm (Pleuracanthus polycaput) that develops a taste for flesh and savages anyone near its waters.",
    habitat: "Deep lakes, deep river estuaries (rare)",
    range: "Greece",
    notes: "Attacks within a 4 m radius (neck length) with 1D6 randomly-chosen heads per Complex Action; destroying one head doesn't stop the others. No more than 2 bites on a single man-sized target per melee Action. Swimming Quickness multiplier 7. Book Body 12/2, Intelligence 1/3."
  },
  {
    name: "Imperial Eagle", page: 63,
    b: 3, q: 5, moveMult: 3, s: 3, c: 4, i: 2, w: 6, e: 6, r: 4, initDice: 3,
    attacks: "5M (talons)",
    powers: "Empathy (LOS), Enhanced Senses (Depth Perception), Fire Resistance, Influence (LOS), Magical Resistance, Search, Weather Control",
    weak: "Vulnerability (Poisons)",
    desc: "A majestic Awakened eagle (Aquila augustus) revered as a wise 'Old One' and medicine-lodge spirit; it senses approaching storms.",
    habitat: "Hills, mountains, forests",
    range: "Europe",
    notes: "Flying Quickness multiplier 7. 3D6 Initiative dice. Book Intelligence 2/4."
  },

  // Batch 7 — J/K/M/N (book p.65–73).
  {
    name: "Jauchekafer", page: 65,
    b: 3, armor: 2, q: 3, moveMult: 3, s: 2, c: 1, i: 1, w: 3, e: 6, r: 2,
    attacks: "3L female / 4M male (mandibles)",
    powers: "Immunity to Pathogens, Immunity to Poisons, Venom",
    weak: "None",
    desc: "A giant Awakened dung/stag beetle (Lucanus fimus) breeding in sewers and polluted ground; its larvae lurk in warm city drains.",
    habitat: "Polluted terrains (especially marshy, wet)",
    range: "Throughout Europe",
    notes: "Flying Quickness multiplier 5. Book Body 3/2, Intelligence 1/3."
  },
  {
    name: "Kludde", page: 67,
    b: 5, q: 6, moveMult: 6, s: 4, c: 1, i: 2, w: 6, e: 7, r: 4, initDice: 3,
    attacks: "5M (canine form)",
    powers: "Alienation (LOS), Blindness (LOS), Desire Reflection (LOS), Fear (LOS, canine form only), Hypnotic Song (Zone ×4, avian form only), Magical Resistance, Magic Sense, Psychokinesis",
    weak: "Allergy (Sunlight, Nuisance)",
    desc: "A Belgian shapeshifting spirit (no accepted taxonomy) with three forms — avian, canine, and feline. Dogs and cats always know it for what it is.",
    habitat: "Urban fringes, plains, grassland, light woodland",
    range: "Belgium and the fringes of surrounding countries",
    notes: "The sheet's printed block is the canine form; the avian and feline forms are under Forms. All forms I2/4 W6 E(7) R4**: Avian B3 Q6×3 S2, 6L Reach −1, flying ×6; Canine B5 Q6×6 S4, 5M; Feline B2 Q6×4 S2, 4L Reach −1. 3D6 Initiative dice. Fear works in canine form only, Hypnotic Song in avian form only.",
    forms: [{ key: "avian", name: "Avian form", body: 3, quickness: 6, strength: 2 },
            { key: "feline", name: "Feline form", body: 2, quickness: 6, strength: 2 }]
  },
  {
    name: "Meistersinger", page: 69,
    b: 20, armor: 2, q: 5, moveMult: 5, s: 14, c: 6, i: 6, w: 6, e: 9, r: 6, initDice: 3,
    attacks: "15D, Reach +1",
    powers: "Animal Control (Fish, Aquatic Mammals), Compulsion (Zone ×5), Dismissal (Zone ×5), Empathy (LOS), Engulf, Enhanced Senses (Sonar), Immunity to Normal Weapons, Influence (LOS), Magic Sense, Search, Sonic Projection",
    weak: "Dietary Requirement (Krill)",
    desc: "A vast, wise Awakened whale (Megaptera palestrina) whose songs carry memory and meaning; it reincarnates alternately as male and female.",
    habitat: "Cold/cool oceans",
    range: "Arctic oceans (autumn/winter), North and Baltic seas (spring/summer)",
    notes: "3D6 Initiative dice. Body 20, Strength 14, Essence 9 — whale-scale. Book Body 20/2."
  },
  {
    name: "Merlin Hawk", page: 71,
    b: 1, q: 5, moveMult: 8, s: 1, c: 5, i: 4, w: 4, e: 7, r: 6, initDice: 3, magic: 5,
    attacks: "2L, Reach −1 (talons)",
    powers: "Animal Control (Avian), Magical Resistance; magically active — casts Detection, Illusion and Manipulation spells. Equivalent magical skills: Magic 5+1D6, Sorcery 4+1D6, Conjuring 4+1D6 (air elementals)",
    weak: "Vulnerability (Willow-wood weapons, Poisons)",
    desc: "A magically-active Awakened falcon (Falco velox) that casts spells and works alongside the druids and bards of Wales, Scotland and Brittany.",
    habitat: "Grassland, hills, moorland; coasts in winter",
    range: "Wales, Scotland, Tir Nan Og, Brittany, Normandy",
    notes: "Flying Quickness multiplier 8. 3D6 Initiative dice. Detects Essence within [Essence] miles and reacts badly to low-Essence (cybered/vampiric) beings. Book Intelligence 4/8."
  },
  {
    name: "Nimue's Salamander", page: 73,
    b: 1, q: 3, moveMult: 2, s: 1, c: 1, i: 1, w: 2, e: 6, r: 2,
    attacks: "1L, Reach −2",
    powers: "Magical Drain (special — see notes), Magic Sense",
    weak: "Vulnerability (Poisons)",
    desc: "A small Swiss salamander (Salamandra exhaurius) that short-circuits magic: it drains the Force from spells cast near it and absorbs the energy to empower itself.",
    habitat: "Damp upland woods, Alpine springs, rivers",
    range: "Switzerland, fringes of the Alps",
    notes: "When a spell is cast within (Essence+2)×Threat-Rating metres, it makes an opposed test (its Essence vs the caster's Magic Rating); each net success reduces the spell's Force by 1, but the caster still resists Drain at full Force. Absorbed energy boosts (for 1D6 hours) Enhanced Physical Attributes, Enhanced Movement, or Magical Resistance. Book Strength 0, Intelligence 1/2."
  },

  // Batch 8 — N/O/P (book p.75–83).
  {
    name: "Nosferatu", page: 75,
    b: 4, q: 4, moveMult: 5, s: 4, c: 5, i: 3, w: 5, e: 7, r: 3, initDice: 2,
    attacks: "Humanoid (+ Essence Drain)",
    powers: "Compulsion (LOS), Enhanced Physical Attributes (Body & Strength, 2×/day for [Essence]D6 turns), Enhanced Senses (Improved Hearing, Low-Light Vision, Thermographic Vision), Essence Drain (Permanent & Temporary), Fear (LOS), Immunity to Age, Immunity to Pathogens, Immunity to Poison/Infection, Influence (LOS), Magical Resistance, Regeneration",
    weak: "Allergy (Sunlight, Extreme), Essence Loss (1 point per 1D6+1 months)",
    desc: "A blind vampire variant (Sanguisuga europa caecus) that begins as an infected metahuman, keeping most of its attributes. Unlike the common vampire it can drain Essence permanently without limit.",
    habitat: "Urban (lives among humans)",
    range: "Central and eastern Europe",
    notes: "Begins as a character — use the higher of the host's attributes or these minimums: Body 4, Strength 4, Charisma 5, Intelligence 3, Willpower 5, Essence min 7. Dual-natured. 2D6 Initiative dice."
  },
  {
    name: "Oracle Owl", page: 77,
    b: 2, q: 5, moveMult: 6, s: 1, c: 4, i: 3, w: 3, e: 6, r: 5, initDice: 3,
    attacks: "5L (talons)",
    powers: "Animal Control (Avians), Empathy, Enhanced Senses (Improved Hearing & Smell, Low-Light Vision, Tactile Sense, Thermographic Vision), Magic Sense, Magical Resistance, Search, Silence (Zone)",
    weak: "Vulnerability (Poisons)",
    desc: "A prophetic Awakened owl (Bubo ignavus maiusculus) reputed for precognition — its acute senses pick up faint seismic and pollutant cues before disaster strikes.",
    habitat: "Dense woodland (wild)",
    range: "Southern and central Europe",
    notes: "Casts detection spells at Force = 2× its Essence, reaching 2× Essence kilometres. Flying Quickness multiplier 6. 3D6 Initiative dice. Book Intelligence 3/6."
  },
  {
    name: "Pegasus", page: 79,
    b: 9, q: 4, moveMult: 6, s: 7, c: 1, i: 2, w: 3, e: 6, r: 5,
    attacks: "6S, Reach +1 (hooves)",
    powers: "Enhanced Reaction (3×/day for [Essence]D6 turns)",
    weak: "Dietary Requirement (Citric Acid)",
    desc: "The winged horse of legend (Equus volatilis amplus), graceful and swift on the wing.",
    habitat: "Grasslands, plains",
    range: "South-central Europe",
    notes: "Flying Quickness multiplier 8. Book Intelligence 2/5."
  },
  {
    name: "Peryton", page: 81,
    b: 8, q: 4, moveMult: 5, s: 7, c: 1, i: 2, w: 3, e: 6, r: 5, initDice: 2,
    attacks: "7S, Reach +1 (antlers; 4S stomp/bite)",
    powers: "Accident (Zone ×3), Enhanced Senses (Depth Perception), Silence (Zone ×3)",
    weak: "None",
    desc: "A winged stag (Cervus insolens) of ill omen, said to cast a man-shaped shadow.",
    habitat: "Cliffs, hills, foothills",
    range: "Southern and east-central Europe",
    notes: "Flying Quickness multiplier 7. 2D6 Initiative dice. Book Intelligence 2/4."
  },
  {
    name: "Protean", page: 83,
    b: 1, q: 3, moveMult: 2, s: 1, c: 1, i: 1, w: 2, e: 4, r: 2,
    attacks: "Special (Engulf)",
    powers: "Adaptive Coloration (Selective), Corrosive Secretions, Engulf",
    weak: "Vulnerability (Alkaline chemical weapons, EM modulations, Fire)",
    desc: "A giant corrosive amoeba (Entamoeba imitatrix) that engulfs and digests prey, mimicking its victims' appearance. It oozes through moist ground and splits when it grows too large.",
    habitat: "Acidic lakes and rivers, marshes, swamps, any non-urban moist ground",
    range: "Throughout northern Europe",
    notes: "Mass 0.5–125 kg. Body is 0/1/2 by mass (<10 / 10–40 / 40+ kg); Strength is 0 under 40 kg, 1 above. Engulfed victims take Water-spell damage plus corrosion each turn. Impact/projectile weapons don't harm it; alkalis, fire and dehydration do. Book Intelligence 0/2."
  },

  // Batch 9 — Q/S (book p.85–93).
  {
    name: "Quicksilver Mongoose", page: 85,
    b: 1, q: 7, moveMult: 4, s: 1, c: 1, i: 2, w: 3, e: 6, r: 5, initDice: 3,
    attacks: "3L, Reach −1 (bite)",
    powers: "Accident (Zone), Enhanced Movement, Hypnotic Dance (as Hypnotic Song except range; affects snakes and creatures under 1 m), Immunity to Poisons (wholly immune to snake venom)",
    weak: "Dietary Requirement (snakes — venom and hepatic enzymes)",
    desc: "A lightning-fast Awakened mongoose (Herpestes illustris) and consummate snake-killer that dances its prey into a stupor before the kill.",
    habitat: "Scrub and open woodland",
    range: "Spain, Portugal, southern France, Sicily, Sardinia, southern Italy",
    notes: "Vs a hypnotized snake the bite is 5D; vs any other hypnotized target 6S. 3D6 Initiative dice. Book Intelligence 2/5."
  },
  {
    name: "Satyr", page: 87,
    b: 2, q: 4, moveMult: 5, s: 2, c: 1, i: 2, w: 3, e: 6, r: 3,
    attacks: "5L",
    powers: "Accident (Zone ×2), Concealment (Personal), Enhanced Reactions (3×/day for [Essence]D6 turns)",
    weak: "Vulnerability (Poisons)",
    desc: "A goat-legged Awakened creature (Capra satyrus) — a nimble climber fond of fermented fruit juice and bananas. (PAE critter, distinct from the Companion's satyr metahuman.)",
    habitat: "Rocky hills and foothills",
    range: "Greece, southern fringes of the Balkan states",
    notes: "−2 to all target numbers for climbing tests; detects water pollutants with a Perception Test using Essence (−2 TN). Book Intelligence 2/4."
  },
  {
    name: "Scintillant Albatross", page: 89,
    b: 3, q: 4, moveMult: 5, s: 3, c: 1, i: 2, w: 3, e: 6, r: 3,
    attacks: "5L",
    powers: "Animal Control (Sea Birds), Empathy (LOS), Enhanced Senses (Low-Light Vision), Influence (LOS); at the equinox (2–5 days) males also gain Flame Projection, Immunity to Fire, and a blinding power",
    weak: "Dietary Requirement (Sea Fish)",
    desc: "A great Awakened albatross (Diomedea scintillans) of the northern seas whose scintillating plumage can dazzle and blind; at the equinox the males turn deadly.",
    habitat: "Oceans and seashore cliffs",
    range: "Flies throughout western and southern Europe; breeds in Scotland and Norway",
    notes: "The blinding feathers cause temporary blindness if observed within 270 m (350 m in bright light); flare-compensation cybereyes are immune. Flying Quickness multiplier 5. Book Intelligence 2/4."
  },
  {
    name: "Scorpyrine", page: 91,
    b: 2, armor: 1, q: 5, moveMult: 2, s: 1, c: 1, i: 1, w: 2, e: 6, r: 3,
    attacks: "4L claws + 5S stinger, Reach −1",
    powers: "Immunity to Fire, Venom",
    weak: "None",
    desc: "A fire-immune Awakened scorpion (Euscorpius igneus) often conditioned as a security animal; it strikes with claws and a venomous sting.",
    habitat: "Wide range (prefers rocks, stones, brick walls, buildings)",
    range: "Southern Europe; occasional in northern European port towns and cities",
    notes: "Two attacks on one target per Complex Action (claws 4L + stinger 5S). In a toxic domain the stinger is 7S or 4D. A claw hit lets it grab (victim Quickness (4) Test); while held it bites with claw + stinger, raising those to 5L / 6S. Book Body 2/1, Intelligence 1/4."
  },
  {
    name: "Spitting Pike", page: 93,
    b: 2, q: 5, moveMult: 5, s: 2, c: 1, i: 1, w: 2, e: 6, r: 4, initDice: 2,
    attacks: "5M bite (scales with size) + corrosive spit",
    powers: "Corrosive Saliva, Engulf, Enhanced Physical Attributes (Strength, 1×/day for [Essence]3D6 turns), Enhanced Senses (Depth Perception)",
    weak: "None",
    desc: "A large predatory Awakened pike (Esox sputare) that spits corrosive saliva at prey before closing to bite and engulf.",
    habitat: "Freshwater lakes, rivers",
    range: "Europe",
    notes: "Body/Strength/bite scale with length: 0–1 m → B1 S1 4M; 1–2 m → B2 S2 5M; 2–3 m → B4 S3 6M; over 3 m → +1 each per ½ m (Body max 7, Strength max 6), bite 8M. Spits corrosive saliva to (Essence)×2 m (victim Quickness Test to dodge); Engulf only works on victims already hit by the saliva. 2D6 Initiative dice. Book Intelligence 1/4."
  },

  // Batch 10 — S/T (book p.95–103).
  {
    name: "Sprite", page: 95,
    b: 2, q: 10, moveMult: 5, s: 1, c: 3, i: 4, w: 4, e: 6, r: 7, initDice: 2,
    attacks: "1M",
    powers: "Concealment (Personal)",
    weak: "None",
    desc: "A tiny winged fairy (no accepted taxonomy) of Tir Nan Og, quick and elusive.",
    habitat: "Insufficient data",
    range: "Tir Nan Og",
    notes: "Flying Quickness multiplier 5. 2D6 Initiative dice."
  },
  {
    name: "Stone Toad", page: 97,
    b: 1, q: 3, moveMult: 2, s: 1, c: 1, i: 1, w: 2, e: 6, r: 4,
    attacks: "1L, Reach −1",
    powers: "Corrosive Secretions",
    weak: "None",
    desc: "A magical toad (Bombina invisus) whose skin secretes acid when startled and a sebaceous hallucinogen when calm; its forebrain bone is prized for enchanting.",
    habitat: "Varied, but always moist terrain",
    range: "Throughout Europe, except very hot/dry countries",
    notes: "The hallucinogen forces a Body Test (TN = the toad's Essence); failure gives the victim the Illusion power for [Essence] hours. The forebrain bone is 1 mineral unit of enchanting material (−1 enchanting TN). Eating one inflicts 8S toxin. Swimming Quickness multiplier 3. Book Intelligence 1/4."
  },
  {
    name: "Storm Dolphin", page: 99,
    b: 4, q: 6, moveMult: 5, s: 4, c: 3, i: 3, w: 5, e: 7, r: 5,
    attacks: "6L",
    powers: "Electrical Projection, Empathy (LOS), Engulf, Enhanced Physical Attributes (Body, 1×/day for [Essence]2D6 turns), Enhanced Senses (Sonar), Magical Resistance, Magic Sense, Movement, Weather Control",
    weak: "None",
    desc: "An aggressive, militant Awakened dolphin (Delphinus periculosis); its pods strike back hard at those who foul the seas.",
    habitat: "Temperate oceans and seas",
    range: "North, Irish and Baltic seas, western Atlantic, Black Sea (rare), Mediterranean (very rare)",
    notes: "Communicates by sonar; manmade sonar within ¼ km disrupts it (+2 TN to Perception). Can distort sonar gear within (Essence)×20 m (+2 TN to sonar detection). Swimming Quickness multiplier. Book Intelligence 3/6."
  },
  {
    name: "Stymphalian", page: 101,
    b: 3, q: 4, moveMult: 3, s: 2, c: 1, i: 2, w: 4, e: 6, r: 3,
    attacks: "5L melee (beak, claws); 4L ranged (arrow feathers)",
    powers: "Enhanced Senses (Improved Hearing), Noxious Breath",
    weak: "Sonic (loud amplified noise)",
    desc: "A metal-feathered marsh bird (Ardea foedus) of Greek myth that launches its razor feathers like arrows.",
    habitat: "Marshes, swamps, estuaries, rivers, coastal waters",
    range: "Scattered throughout southern Europe",
    notes: "Ambient noise above 90 dB forces a Body Resistance Test vs 3L and a Willpower (4) Test; high noise (110 dB+) drives it off and raises others' target numbers. Arrow-feather range table (E = Essence): Short 0–E, Medium E+1–2E, Long 2E+1–4E, Extreme 4E+1–6E. Flying Quickness multiplier 7. Book Intelligence 2/4."
  },
  {
    name: "Tarantella", page: 103,
    b: 1, q: 4, moveMult: 4, s: 1, c: 1, i: 1, w: 2, e: 6, r: 3,
    attacks: "Venom bite, [Essence]M, Reach −1",
    powers: "Enhanced Senses (Thermographic Vision), Venom",
    weak: "None",
    desc: "A giant Awakened wolf spider (Lycosa saltator) whose venom sets victims dancing uncontrollably. Kept, improbably, as a pet.",
    habitat: "Wide range of damp land terrains",
    range: "Most of southern Europe",
    notes: "Venom secondary effect: Body Test (TN = the spider's Essence); failure makes the victim jerky and uncoordinated for [Essence]D6 turns (a 'dancing spell'), repeating until they score 1+ successes on the Body Test at its end. Each dancing spell deals 6L Stun. Book Strength 0, Intelligence 1/3."
  },

  // Batch 11 — V/W (book p.105–113); the end of the bestiary.
  {
    name: "Vampiric Pawn", page: 105,
    b: 3, q: 3, moveMult: 3, s: 4, c: 3, i: 3, w: 5, e: 2, r: 3,
    attacks: "Humanoid",
    powers: "Immunity to Age, Immunity to Normal Weapons",
    weak: "Dietary Requirement (Essence from its vampire/nosferatu master), Essence Loss",
    desc: "A thrall (no accepted taxonomy) made when a vampire or nosferatu drains a victim's Essence to 0 and feeds it their blood. It keeps its former self's attributes and serves its master.",
    habitat: "With its vampiric/nosferatu master",
    range: "Throughout Europe",
    notes: "Attributes are the original character's, with minimums Strength 4 and Willpower 5; current Essence = 1D6 (minimum 2), suppliable by the master. Set its attributes to match the host. Gains 1 Essence per box of harm it makes a victim do under its master's influence; loses 1 Essence erratically (1D6 months)."
  },
  {
    name: "Volleying Porcupine", page: 107,
    b: 1, q: 4, moveMult: 2, s: 1, c: 1, i: 1, w: 4, e: 6, r: 3,
    attacks: "3L melee; quill volley 6L (close) / 5L (far)",
    powers: "Enhanced Senses (Low-Light Vision), Spraying (Range: ¼ normal)",
    weak: "Dietary Requirement (Salt)",
    desc: "An Awakened porcupine (Hystrix sagittarius) that launches volleys of quills at attackers; a melee attacker risks getting stuck.",
    habitat: "Rocky terrain, woodland",
    range: "Hot southern European countries",
    notes: "Melee attackers make a Quickness Test (TN = its Essence) or take 6L from quills. Ranged quill range table (E = Essence): Short 0–(E−1) 6L, Medium E–(2E−2) 6L, Long (2E−1)–3E 5L, Extreme (3E+1)–(4E−2) 5L; victim Quickness Test (TN = Essence+1) to evade. Book Intelligence 1/3."
  },
  {
    name: "Wild Minotaur", page: 109,
    b: 12, armor: 1, q: 3, moveMult: 5, s: 11, c: 1, i: 1, w: 6, e: 4, r: 2,
    attacks: "7D, Reach +1",
    powers: "Confusion (Zone ×3), Enhanced Physical Attributes (Strength, 3×/day for [Essence]D6 turns), Enhanced Senses (Low-Light Vision, Thermographic Vision)",
    weak: "None",
    desc: "A savage bull-headed brute (Aurochs atrox) lurking in caves and tunnels; it is unaffected by all illusion spells.",
    habitat: "Caves, underground excavations",
    range: "Greece (very rare), Albania, Romania, Poland",
    notes: "Book Body 12/1, Intelligence 1/6."
  },
  {
    name: "Wraith", page: 111,
    b: 10, q: 12, moveMult: 3, s: 6, c: 4, i: 7, w: 10, e: 12, r: 7,
    attacks: "Special (harm via Influence)",
    powers: "Confusion (Zone ×2), Fear (Zone ×2), Immunity to Pathogens, Immunity to Poisons, Influence (Zone ×2), Magical Resistance, Magic Sense, Manifestation",
    weak: "None known",
    desc: "A malevolent free spirit (Umbra metuculosus) born of violence, haunting the places where it died and driving the living to harm one another.",
    habitat: "Sites of violence, rural or urban",
    range: "Throughout Europe",
    notes: "Acts as a free spirit (Grimoire II) with a Spirit Energy Rating: it starts at 0 and rises 1 per box of Stun/Physical damage a victim under its Influence inflicts on another, up to 2× its Essence. Dual-natured (Essence 12 astral)."
  },
  {
    name: "Wyrd Mantis", page: 113,
    b: 2, armor: 2, q: 5, moveMult: 4, s: 2, c: 1, i: 2, w: 2, e: 6, r: 3,
    attacks: "4M (female form; male 5L)",
    powers: "Adaptive Coloration (Selective), Enhanced Senses (Low-Light Vision), Enhanced Physical Attributes (Quickness, 3×/day for [Essence]D6 turns), Immunity to Poisons, Influence (females only, LOS), Venom",
    weak: "None",
    desc: "A giant Awakened praying mantis (Mantis malus); the larger females are the dangerous ones, and insect shamans prize them.",
    habitat: "Woodland, forest",
    range: "Central and southern Europe",
    notes: "Stats are the female form. Male form: B1/1 Q4×4 S1 I1/4, 5L. Flying Quickness multiplier 4, but it can only fly once per hour for [Essence]D6 turns. Book Body 2/2 (female), Intelligence 2/5 (female)."
  },

  // Batch 12 — Appendix I: Faerie Critters (book p.116–120).
  {
    name: "Domovoi", page: 116,
    b: 3, q: 4, moveMult: 5, s: 1, c: 4, i: 3, w: 2, e: 6, r: 5,
    attacks: "5L, Reach −1",
    powers: "Accident (Domain, Home), Concealment (Personal), Darkness, Enhanced Physical Attributes (Quickness, 4×/day for [Essence×Essence] turns), Enhanced Senses (Low-Light Vision), Guard, Influence (LOS), Manifestation, Search",
    weak: "None",
    desc: "A Slavic house-spirit (Anima mansuetas) — a free-willed brownie-like servant that adopts a rural household, guards it, and warns of danger. It fears cats and dogs.",
    habitat: "Households in rural areas",
    range: "Throughout Europe, especially eastern Europe",
    notes: "Uses Influence to unsettle intruders, Accident to repel them, and Search to sense threats to its household. Book Intelligence 3/5."
  },
  {
    name: "Knocker", page: 119,
    b: 4, q: 3, moveMult: 3, s: 4, c: 2, i: 3, w: 6, e: 6, r: 3,
    attacks: "6L, Reach −1",
    powers: "Accident (Zone), Control Resistance, Enhanced Physical Attributes (Strength & Body, 4×/day for [Essence×Essence] turns), Enhanced Senses (Low-Light Vision, Thermographic Vision), Fading, Glamour (Zone ×4; negate with TN [3×Essence]+2), Magic Sense, Magical Resistance, Masking",
    weak: "Allergy (Sunlight, Severe)",
    desc: "A reclusive mining spirit (a knocker or rapper) that haunts mountains and mines, glamouring its territory and triggering 'accidental' rockfalls to drive off intruders.",
    habitat: "Inside mountains and hills, inside mines",
    range: "Throughout Europe",
    notes: "Avoids all contact with (meta)humanity. Some possess shamanic talents (earth/mountain spirits). Book Intelligence 3/5."
  },
  {
    name: "Wild Hunt — Hound", page: 120,
    b: 4, q: 6, moveMult: 8, s: 4, c: 1, i: 2, w: 6, e: 6, r: 5, initDice: 3,
    attacks: "7S",
    powers: "(Collective) Alienation/Confusion/Glamour (Zone ×5), Fear (Zone ×2), Control Resistance, Fading, Enhanced Senses (Low-Light, Thermographic Vision), Immunity to Age/Cold/Fire/Normal Weapons/Pathogens/Poisons, Magic Sense, Magical Resistance, Manifestation, Search. Hounds also: Enhanced Senses (Improved Smell), Sonic Projection",
    weak: "Allergy (Sunlight, Extreme)",
    desc: "A spectral hound of the Wild Hunt — part of a ghostly host that rides the night sky. Travels (usually flying) over any terrain.",
    habitat: "No natural habitat",
    range: "Throughout Europe",
    notes: "Member of the Wild Hunt (Appendix I). Cannot be affected by movement-altering magic. 3D6 Initiative dice. Book Intelligence 2/6."
  },
  {
    name: "Wild Hunt — Steed", page: 120,
    b: 9, q: 8, moveMult: 8, s: 9, c: 1, i: 2, w: 6, e: 6, r: 5, initDice: 3,
    attacks: "6D, Reach +1",
    powers: "(Collective Wild Hunt powers) plus Steeds: Flame Projection, Noxious Breath",
    weak: "Allergy (Sunlight, Extreme)",
    desc: "A fiery spectral steed of the Wild Hunt, carrying a ghostly huntsman across the sky and breathing flame.",
    habitat: "No natural habitat",
    range: "Throughout Europe",
    notes: "Member of the Wild Hunt (Appendix I). Shares the host's collective powers (see the Hound). 3D6 Initiative dice. Book Intelligence 2/6."
  },
  {
    name: "Wild Hunt — Huntsman", page: 120,
    b: 8, q: 7, moveMult: 8, s: 8, c: 1, i: 6, w: 8, e: 10, r: 8, initDice: 3,
    attacks: "10S",
    powers: "(Collective Wild Hunt powers — see the Hound)",
    weak: "Allergy (Sunlight, Extreme)",
    desc: "A spectral huntsman of the Wild Hunt — one of the riders in the ghostly host.",
    habitat: "No natural habitat",
    range: "Throughout Europe",
    notes: "Member of the Wild Hunt (Appendix I). Shares the collective powers. 3D6 Initiative dice."
  },
  {
    name: "Wild Hunt — Leader", page: 120,
    b: 10, q: 8, moveMult: 8, s: 10, c: 1, i: 7, w: 10, e: 12, r: 10, initDice: 3,
    attacks: "12D",
    powers: "(Collective Wild Hunt powers) plus the Leader: Animal Control (all normal critters), Cold Aura (Personal), Electrical Projection, Paralyzing Touch, Weather Control; casts combat spells with Attribute/Skill ratings equal to its current Essence",
    weak: "Allergy (Sunlight, Extreme)",
    desc: "The lead huntsman of the Wild Hunt — the most powerful member of the host, immune to illusion and able to bend the storm and the beasts to its will.",
    habitat: "No natural habitat",
    range: "Throughout Europe",
    notes: "Member of the Wild Hunt (Appendix I). The leader cannot be affected by illusion spells. 3D6 Initiative dice. Essence 12 (astral)."
  }
];

for (const c of CRITTERS) {
  const w = critter(c);
  const safe = c.name.replace(/[^A-Za-z0-9]+/g, "_");
  writeFileSync(`${DIR}/${safe}_${w._id}.json`, JSON.stringify(w, null, 2) + "\n");
}
console.log(`wrote ${CRITTERS.length} critter(s) to ${DIR}`);

// Loud on fallback. A silent placeholder is exactly how the RBB portraits went
// missing for a whole release.
if (missingArt.size) {
  console.warn(`\n  ${missingArt.size} critter(s) fell back to the placeholder icon:`);
  for (const n of missingArt) console.warn(`    - ${n}  (expected ${ART_DIR}/${slugify(n)}.webp)`);
  console.warn("  Generate that art, then re-run this script — it wires portraits automatically.\n");
} else {
  console.log("  every critter resolved to real portrait art ✓");
}
