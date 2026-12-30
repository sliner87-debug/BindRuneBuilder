export type AettName = "Freyr's" | "Heimdall's" | "Tyr's";

export interface RuneDefinition {
  id: string;
  order: number;
  name: string;
  phonetic: string;
  protoName: string;
  ipa: string;
  pronounceSimple: string;
  chantFormula: string;
  vocalCue: string;
  aett: AettName;
  /** Pure straight-line SVG path data on unified 100x160 coordinate grid (stave axis x=50, cap y=20, base y=140). */
  pathData: string;
  keywords: string;
  uprightMeaning: string;
  merkstaveMeaning: string;
  isRotationallySymmetrical: boolean;
  hasCentralStave: boolean;
}

export const AETT_ORDER: AettName[] = ["Freyr's", "Heimdall's", "Tyr's"];

export const ELDER_FUTHARK: RuneDefinition[] = [
  // Freyr's Ætt (1–8)
  {
    id: 'fehu',
    order: 1,
    name: 'Fehu',
    phonetic: 'f',
    protoName: '*Fehu',
    ipa: '/ˈɸe.hu/',
    pronounceSimple: 'FEH-hoo',
    chantFormula: 'Ffff — feh — fe — fa — fi — fo — fuuu',
    vocalCue:
      'Use a soft bilabial "f" (lips nearly touching instead of teeth on lip), then a crisp short "eh" and a breathy "hoo".',
    aett: "Freyr's",
    pathData: 'M 50 140 L 50 20 M 50 56 L 82 24 M 50 92 L 82 60',
    keywords: 'Cattle · Mobile wealth · Momentum',
    uprightMeaning:
      'Active prosperity, earned abundance, creative fuel, and the circulating energy that sustains material ventures.',
    merkstaveMeaning:
      'Stagnation, resource leakage, short-sighted greed, burnout, or clinging too tightly to what needs to move.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'uruz',
    order: 2,
    name: 'Uruz',
    phonetic: 'u',
    protoName: '*Ūruz',
    ipa: '/ˈuː.ruz/',
    pronounceSimple: 'OO-rooz',
    chantFormula: 'Oooo — urrr — uuu',
    vocalCue:
      'Hold a deep, rounded chest vowel "oo" as in "moon", lightly roll the alveolar "r" on the tip of the tongue, and finish on a voiced "z".',
    aett: "Freyr's",
    pathData: 'M 28 140 L 28 20 L 72 56 L 72 140',
    keywords: 'Aurochs · Vitality · Raw strength',
    uprightMeaning:
      'Untamed physical endurance, grounded resilience, formative willpower, and the courage to cross a threshold.',
    merkstaveMeaning:
      'Diminished stamina, misdirected force, stubborn inertia, or feeling overwhelmed by sudden upheaval.',
    isRotationallySymmetrical: false,
    hasCentralStave: false,
  },
  {
    id: 'thurisaz',
    order: 3,
    name: 'Thurisaz',
    phonetic: 'th',
    protoName: '*Þurisaz',
    ipa: '/ˈθu.ri.sɑz/',
    pronounceSimple: 'THOO-ree-sahz',
    chantFormula: 'Thhhh — thur — thoo-ree-sahzzz',
    vocalCue:
      'Begin with an unvoiced sharp "th" (as in "thorn"), drop to a short "u", tap a rolled "r", and hiss cleanly into "sahz".',
    aett: "Freyr's",
    pathData: 'M 50 140 L 50 20 M 50 48 L 82 80 L 50 112',
    keywords: 'Thorn · Defense · Catalyst',
    uprightMeaning:
      'Deliberate protection, decisive boundaries, controlled force, and clearing obstacles before a major undertaking.',
    merkstaveMeaning:
      'Impulsive friction, defensiveness, vulnerability to rash choices, or lingering resentment after conflict.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'ansuz',
    order: 4,
    name: 'Ansuz',
    phonetic: 'a',
    protoName: '*Ansuz',
    ipa: '/ˈɑn.suz/',
    pronounceSimple: 'AHN-sooz',
    chantFormula: 'Aaaah — ahn-suuuz',
    vocalCue:
      'Open the throat on a broad, nasalized "ah" (as in "father"), glide cleanly through "n-s", and exhale smoothly on "ooz".',
    aett: "Freyr's",
    pathData: 'M 50 140 L 50 20 M 50 24 L 82 56 M 50 64 L 82 96',
    keywords: 'Breath · Signal · Articulation',
    uprightMeaning:
      'Clear communication, sharp insight, inspired speech, attentive listening, and meaningful counsel.',
    merkstaveMeaning:
      'Misunderstanding, noisy distortion, withheld truth, rhetorical manipulation, or ignoring clear signals.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'raidho',
    order: 5,
    name: 'Raidho',
    phonetic: 'r',
    protoName: '*Raidō',
    ipa: '/ˈrɑi.ðoː/',
    pronounceSimple: 'RYE-thoh',
    chantFormula: 'Rrrr — rye-thooo',
    vocalCue:
      'Roll the initial "r" rhythmically, glide from "ah" to "ee" ("rye"), and soften the middle consonant to a voiced "th" (as in "that") before a long "oh".',
    aett: "Freyr's",
    pathData: 'M 50 140 L 50 20 L 80 50 L 50 80 L 82 140',
    keywords: 'Ride · Rhythm · Right order',
    uprightMeaning:
      'Purposeful travel, steady cadence, structural alignment, and moving deliberately toward a well-mapped goal.',
    merkstaveMeaning:
      'Disrupted rhythm, detours, rigid inflexibility, impatience with timing, or losing sight of the wider route.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'kenaz',
    order: 6,
    name: 'Kenaz',
    phonetic: 'k',
    protoName: '*Kaunan',
    ipa: '/ˈkɑu.nɑn/',
    pronounceSimple: 'KOW-nahn / KEH-nahz',
    chantFormula: 'Kah — keh — kow-nahn',
    vocalCue:
      'Strike a crisp, unaspirated velar "k" from the soft palate, opening quickly into a warm diphthong "ow" (or "eh" in modern *Kenaz) and resonant nasal "n".',
    aett: "Freyr's",
    pathData: 'M 74 36 L 30 80 L 74 124',
    keywords: 'Torch · Craft · Illumination',
    uprightMeaning:
      'Controlled creative fire, technical mastery, sudden clarity, and transforming raw ideas into finished craft.',
    merkstaveMeaning:
      'Dimmed inspiration, creative fatigue, exposure of hidden flaws, or letting ambition flare out of control.',
    isRotationallySymmetrical: false,
    hasCentralStave: false,
  },
  {
    id: 'gebo',
    order: 7,
    name: 'Gebo',
    phonetic: 'g',
    protoName: '*Gebō',
    ipa: '/ˈɣe.βoː/',
    pronounceSimple: 'GHEH-voh',
    chantFormula: 'Ghhh-eh — geh-booo',
    vocalCue:
      'Articulate a soft voiced fricative "g" at the back of the throat (lighter than hard English "g"), with balanced breath across both syllables.',
    aett: "Freyr's",
    pathData: 'M 18 24 L 82 136 M 82 24 L 18 136',
    keywords: 'Gift · Exchange · Equilibrium',
    uprightMeaning:
      'Balanced reciprocity, trusted alliance, generous trade, and commitments where both sides retain autonomy.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); imbalance appears as obligation, over-giving, or one-sided terms.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },
  {
    id: 'wunjo',
    order: 8,
    name: 'Wunjo',
    phonetic: 'w',
    protoName: '*Wunjō',
    ipa: '/ˈwun.joː/',
    pronounceSimple: 'WOON-yoh',
    chantFormula: 'Wuuu — woon-yooo',
    vocalCue:
      'Round the lips tightly for a sustained "w", hum into "n", and brighten seamlessly on the palatal "yoh" with relaxed jaw resonance.',
    aett: "Freyr's",
    pathData: 'M 50 140 L 50 20 L 82 52 L 50 84',
    keywords: 'Joy · Harmony · Belonging',
    uprightMeaning:
      'Earned satisfaction, shared fellowship, calm alignment of effort and outcome, and constructive morale.',
    merkstaveMeaning:
      'Alienation, forced optimism, lingering dissonance within a team, or celebrating before work is complete.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },

  // Heimdall's Ætt (9–16)
  {
    id: 'hagalaz',
    order: 9,
    name: 'Hagalaz',
    phonetic: 'h',
    protoName: '*Hagalaz',
    ipa: '/ˈhɑ.ɣɑ.lɑz/',
    pronounceSimple: 'HAH-ghah-lahz',
    chantFormula: 'Hhhh — hah-gah-lahzzz',
    vocalCue:
      'Release an audible diaphragmatic "h" sigh, soften the middle "g" into a breathy glide, and strike a crisp "l" before humming out on "z".',
    aett: "Heimdall's",
    pathData: 'M 26 20 L 26 140 M 74 20 L 74 140 M 26 60 L 74 100',
    keywords: 'Hail · Disruption · Reset',
    uprightMeaning:
      'Unplanned interruption that strips away fragile structures, forcing renewal and revealing what holds firm.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow pressure shows up as resistance to unavoidable change.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },
  {
    id: 'nauthiz',
    order: 10,
    name: 'Nauthiz',
    phonetic: 'n',
    protoName: '*Nauþiz',
    ipa: '/ˈnɑu.θiz/',
    pronounceSimple: 'NOW-theez',
    chantFormula: 'Nnnn — now-theezzz',
    vocalCue:
      'Hold a steady nasal hum "nnnn" behind the teeth, press into the open "ow" diphthong, and bite cleanly through an unvoiced "th" into "eez".',
    aett: "Heimdall's",
    pathData: 'M 50 20 L 50 140 M 22 60 L 78 100',
    keywords: 'Need · Friction · Endurance',
    uprightMeaning:
      'Resourceful self-reliance born from constraint, sharp focus on essentials, and patience under pressure.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow expression appears as scarcity anxiety or forcing timing.',
    isRotationallySymmetrical: true,
    hasCentralStave: true,
  },
  {
    id: 'isa',
    order: 11,
    name: 'Isa',
    phonetic: 'i',
    protoName: '*Īsaz',
    ipa: '/ˈiː.sɑz/',
    pronounceSimple: 'EE-sahz',
    chantFormula: 'Eeee — eee-sahzzz',
    vocalCue:
      'Sustain a high, crystalline, straight-toned "eee" vowel (like "see") without vibrato before cooling cleanly through "s" into a quiet buzz.',
    aett: "Heimdall's",
    pathData: 'M 50 20 L 50 140',
    keywords: 'Ice · Stillness · Consolidation',
    uprightMeaning:
      'Focused stillness, deliberate pause, preservation of energy, and crisp clarity before resuming motion.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow expression manifests as rigidity, numbness, or deadlock.',
    isRotationallySymmetrical: true,
    hasCentralStave: true,
  },
  {
    id: 'jera',
    order: 12,
    name: 'Jera',
    phonetic: 'j',
    protoName: '*Jēran',
    ipa: '/ˈjɛː.rɑn/',
    pronounceSimple: 'YEH-rahn',
    chantFormula: 'Yeee — yeh-rahnnn',
    vocalCue:
      'Pronounce "j" as a bright "y" (never English "j"), hold a wide "eh" vowel, roll the "r" once, and let the final "n" turn circularly back into the breath.',
    aett: "Heimdall's",
    pathData: 'M 44 24 L 18 58 L 44 92 M 56 68 L 82 102 L 56 136',
    keywords: 'Year · Cycle · Harvest',
    uprightMeaning:
      'Seasonal ripening, compound rewards from consistent effort, organic timing, and dependable continuity.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow expression appears as rushing outcomes or repeating old ruts.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },
  {
    id: 'eihwaz',
    order: 13,
    name: 'Eihwaz',
    phonetic: 'ï',
    protoName: '*Īwaz',
    ipa: '/ˈiː.wɑz/',
    pronounceSimple: 'EYE-wahz / EE-wahz',
    chantFormula: 'Eee-eye — wahzzz',
    vocalCue:
      'Bridge the narrow front "ee" vowel smoothly into "eye" and an open "ah", feeling resonance drop from the skull down into the chest spine.',
    aett: "Heimdall's",
    pathData: 'M 50 20 L 50 140 M 50 20 L 76 46 M 50 140 L 24 114',
    keywords: 'Yew · Axis · Continuity',
    uprightMeaning:
      'Flexible endurance, deep structural backbone, steady transition across phases, and quiet long-term resolve.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow expression shows as hesitation between two worlds or drift.',
    isRotationallySymmetrical: true,
    hasCentralStave: true,
  },
  {
    id: 'perthro',
    order: 14,
    name: 'Perthro',
    phonetic: 'p',
    protoName: '*Perþō',
    ipa: '/ˈper.θoː/',
    pronounceSimple: 'PEHR-thoh',
    chantFormula: 'Peh — pehr-thooo',
    vocalCue:
      'Release a crisp, lightly puffed "p", roll the "r" tightly into a sharp unvoiced "th", and end on a lingering dark "oh".',
    aett: "Heimdall's",
    pathData: 'M 50 20 L 50 140 M 50 20 L 82 44 L 82 60 M 50 140 L 82 116 L 82 100',
    keywords: 'Lot cup · Chance · Mystery',
    uprightMeaning:
      'Unseen variables, calculated risk, pattern recognition amid uncertainty, and fertile potential before the roll.',
    merkstaveMeaning:
      'Unwelcome surprises, reluctance to release control, over-reliance on luck, or repeating unresolved patterns.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'algiz',
    order: 15,
    name: 'Algiz',
    phonetic: 'z',
    protoName: '*Algiz',
    ipa: '/ˈɑl.ɣiz/',
    pronounceSimple: 'AHL-gheez',
    chantFormula: 'Ahl — gheez — zzzzz',
    vocalCue:
      'Anchor on a clear "ahl", lightly voice the throat "gh" into "ee", and finish by sustaining a humming "zzzz" vibration behind the upper teeth.',
    aett: "Heimdall's",
    pathData: 'M 50 140 L 50 20 M 50 62 L 20 32 M 50 62 L 80 32',
    keywords: 'Elk · Vigilance · Sanctuary',
    uprightMeaning:
      'Heightened awareness, protective instinct, upright integrity, and standing alert at the edge of open ground.',
    merkstaveMeaning:
      'Lowered guard, porous boundaries, overextension, or missing subtle warning signs before they escalate.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'sowilo',
    order: 16,
    name: 'Sowilo',
    phonetic: 's',
    protoName: '*Sōwilō',
    ipa: '/ˈsoː.wi.loː/',
    pronounceSimple: 'SOH-wee-loh',
    chantFormula: 'Ssss — soh-wee-looo',
    vocalCue:
      'Draw a sharp sibilant "ssss" breath inward or outward, then ring out three bright vowels "oh — wee — oh" with steady solar projection.',
    aett: "Heimdall's",
    pathData: 'M 68 20 L 32 74 L 68 86 L 32 140',
    keywords: 'Sun · Clarity · Victory',
    uprightMeaning:
      'Direct illumination, decisive momentum, high visibility, wholeness, and confidence grounded in action.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); excess appears as harsh glare, ego rigidity, or exhaustion.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },

  // Tyr's Ætt (17–24)
  {
    id: 'tiwaz',
    order: 17,
    name: 'Tiwaz',
    phonetic: 't',
    protoName: '*Tīwaz',
    ipa: '/ˈtiː.wɑz/',
    pronounceSimple: 'TEE-wahz',
    chantFormula: 'T-eee — tee-wahzzz',
    vocalCue:
      'Strike a clean dental "t" on the tongue ridge, lift into a focused long "ee", and anchor the ending on a steady "wahz".',
    aett: "Tyr's",
    pathData: 'M 50 140 L 50 20 M 50 20 L 20 50 M 50 20 L 80 50',
    keywords: 'Spear · Justice · Resolve',
    uprightMeaning:
      'Principled commitment, strategic focus, fair judgment, disciplined leadership, and aiming straight at the mark.',
    merkstaveMeaning:
      'Misaligned conviction, wavering discipline, short-term compromise of principles, or energy spent without direction.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'berkano',
    order: 18,
    name: 'Berkano',
    phonetic: 'b',
    protoName: '*Berkanan',
    ipa: '/ˈber.kɑ.nɑn/',
    pronounceSimple: 'BEHR-kah-nahn',
    chantFormula: 'Buh — behr-kah-nahn',
    vocalCue:
      'Part the lips gently on a warm voiced "b", tap a soft rolled "r", and let the final syllables settle into a grounded, nurturing nasal hum.',
    aett: "Tyr's",
    pathData: 'M 50 140 L 50 20 L 80 50 L 50 80 L 80 110 L 50 140',
    keywords: 'Birch · Renewal · Incubation',
    uprightMeaning:
      'Quiet growth, nurturing structure, patient gestation of new projects, and steady regeneration after winter.',
    merkstaveMeaning:
      'Stifled growth, over-protectiveness, neglecting foundations, or stalling a project past its season to launch.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'ehwaz',
    order: 19,
    name: 'Ehwaz',
    phonetic: 'e',
    protoName: '*Ehwaz',
    ipa: '/ˈe.ʍɑz/',
    pronounceSimple: 'EH-wahz',
    chantFormula: 'Eh — hwahzzz',
    vocalCue:
      'Begin with a level mid "eh" (as in "bed"), pass a brief breathy "hw" exhale (like old "wh" in "wheel"), and finish smoothly on "ahz".',
    aett: "Tyr's",
    pathData: 'M 24 140 L 24 20 L 50 58 L 76 20 L 76 140',
    keywords: 'Steed · Trust · Synergy',
    uprightMeaning:
      'Synchronized partnership, smooth forward progress, mutual reliability, and coordinated motion between equals.',
    merkstaveMeaning:
      'Restlessness, misaligned pacing, broken trust in collaboration, or pulling in opposing directions.',
    isRotationallySymmetrical: false,
    hasCentralStave: false,
  },
  {
    id: 'mannaz',
    order: 20,
    name: 'Mannaz',
    phonetic: 'm',
    protoName: '*Mannaz',
    ipa: '/ˈmɑn.nɑz/',
    pronounceSimple: 'MAHN-nahz',
    chantFormula: 'Mmmm — mahn-nahzzz',
    vocalCue:
      'Hum "mmmm" with closed lips until the cheekbones vibrate, double the "n" gently across the midpoint, and release on a calm "ahz".',
    aett: "Tyr's",
    pathData: 'M 24 140 L 24 20 L 76 72 M 76 140 L 76 20 L 24 72',
    keywords: 'Self · Intellect · Community',
    uprightMeaning:
      'Self-awareness, shared humanity, collaborative intelligence, balanced perspective, and honest reflection.',
    merkstaveMeaning:
      'Echo chambers, detachment from peers, self-doubt, blind spots, or mistaking isolation for independence.',
    isRotationallySymmetrical: false,
    hasCentralStave: false,
  },
  {
    id: 'laguz',
    order: 21,
    name: 'Laguz',
    phonetic: 'l',
    protoName: '*Laguz',
    ipa: '/ˈlɑ.ɣuz/',
    pronounceSimple: 'LAH-ghooz',
    chantFormula: 'Llll — lah-guuuz',
    vocalCue:
      'Let the liquid "l" roll cleanly off the upper ridge, soften the middle "g" into a flowing throat breath, and pour outward on "ooz".',
    aett: "Tyr's",
    pathData: 'M 50 140 L 50 20 L 82 52',
    keywords: 'Water · Flow · Intuition',
    uprightMeaning:
      'Adaptive momentum, quiet intuition, emotional fluency, and finding the natural path around rigid barriers.',
    merkstaveMeaning:
      'Emotional fog, aimless drift, avoidance of firm decisions, or feeling pulled under by unexamined currents.',
    isRotationallySymmetrical: false,
    hasCentralStave: true,
  },
  {
    id: 'ingwaz',
    order: 22,
    name: 'Ingwaz',
    phonetic: 'ng',
    protoName: '*Ingwaz',
    ipa: '/ˈiŋ.ɡwɑz/',
    pronounceSimple: 'EENG-wahz',
    chantFormula: 'Eee-nggg — wahzzz',
    vocalCue:
      'Draw "ee" right into the resonant back-of-tongue "ng" hum (as in "sing"), hold the nasal vibration at the crown, then open into "wahz".',
    aett: "Tyr's",
    pathData: 'M 50 32 L 82 80 L 50 128 L 18 80 L 50 32',
    keywords: 'Seed · Completion · Focus',
    uprightMeaning:
      'Contained potential, clean closure of a chapter, concentrated reserves, and readiness for a decisive new start.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow pressure shows up as lingering in preparation too long.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },
  {
    id: 'dagaz',
    order: 23,
    name: 'Dagaz',
    phonetic: 'd',
    protoName: '*Dagaz',
    ipa: '/ˈdɑ.ɣɑz/',
    pronounceSimple: 'DAH-ghahz',
    chantFormula: 'Dah — dah-gahzzz',
    vocalCue:
      'Tap a firm voiced "d", open equally on both balanced "ah" vowels across the center breath, and close evenly on "z".',
    aett: "Tyr's",
    pathData: 'M 20 26 L 20 134 L 80 26 L 80 134 L 20 26',
    keywords: 'Daybreak · Polarity · Shift',
    uprightMeaning:
      'Breakthrough clarity, balanced opposites, swift awakening, and stepping decisively across dawn’s threshold.',
    merkstaveMeaning:
      'Rotationally symmetrical (no inverted Merkstave); shadow expression shows as overlooking transition steps in haste.',
    isRotationallySymmetrical: true,
    hasCentralStave: false,
  },
  {
    id: 'othala',
    order: 24,
    name: 'Othala',
    phonetic: 'o',
    protoName: '*Ōþalan',
    ipa: '/ˈoː.θɑ.lɑn/',
    pronounceSimple: 'OH-thah-lahn',
    chantFormula: 'Oooo — oh-thah-lahnnn',
    vocalCue:
      'Begin with a deep, long rounded "oh" from the chest, pass cleanly over an unvoiced "th", and ground the phrase on "lahn".',
    aett: "Tyr's",
    pathData: 'M 28 140 L 74 62 L 50 22 L 26 62 L 72 140',
    keywords: 'Heritage · Enclosure · Legacy',
    uprightMeaning:
      'Durable foundations, inherited wisdom, intentional home or craft, and protecting what holds lasting value.',
    merkstaveMeaning:
      'Clinging to outdated dogma, insularity, tension with inherited expectations, or neglecting structural upkeep.',
    isRotationallySymmetrical: false,
    hasCentralStave: false,
  },
];

export const RUNE_MAP: Record<string, RuneDefinition> = Object.fromEntries(
  ELDER_FUTHARK.map((rune) => [rune.id, rune])
);
