import { ELDER_FUTHARK, RUNE_MAP, type RuneDefinition } from '../data/elderFuthark';
import { computeReductionChain, type ReductionResult } from './gematria';
import type { PlacedRune } from '../types/forge';

export type LigatureFusionMode =
  | 'same-stave'
  | 'stacked'
  | 'mirrored'
  | 'interlocked';

export interface CuratedLigatureSpec {
  primaryId: string;
  secondaryId: string;
  ligaturePhonetic: string;
  title: string;
  traditionTag: string;
  historicalBasis: string;
  traditionalMeaning: string;
  recommendedFusion: LigatureFusionMode;
}

export interface BinaryLigatureAnalysis {
  key: string;
  primary: RuneDefinition;
  secondary: RuneDefinition;
  isHistorical: boolean;
  ligaturePhonetic: string;
  title: string;
  traditionTag: string;
  historicalBasis: string;
  traditionalMeaning: string;
  structuralNote: string;
  recommendedFusion: LigatureFusionMode;
  gematriaSum: number;
  reduction: ReductionResult;
}

const CURATED_LIGATURES: CuratedLigatureSpec[] = [
  {
    primaryId: 'gebo',
    secondaryId: 'ansuz',
    ligaturePhonetic: 'ga',
    title: 'Gibu Auja Formula',
    traditionTag: 'Kragehul & Seeland-II Bracteate Tradition',
    historicalBasis:
      'Attested on the 5th-century Kragehul spear-shaft (Funen, Denmark) where triple-linked ga-bindrunes abbreviate "gibu auja" ("I give good fortune").',
    traditionalMeaning:
      'Reciprocal blessing, sacred hospitality, and the alignment of speech or oath with generous fortune.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'ansuz',
    secondaryId: 'laguz',
    ligaturePhonetic: 'al',
    title: 'Alu Consecration Axis',
    traditionTag: 'Migration Period Amulet & Bracteate Formula',
    historicalBasis:
      'Echoes the widespread Elder Futhark charm word "alu" found on Scandinavian bracteates and rune-stones, associated with sacred protection and vitality.',
    traditionalMeaning:
      'Inspired protection, fluid intuition anchored by clear breath, and consecrated sanctuary.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'laguz',
    secondaryId: 'ansuz',
    ligaturePhonetic: 'la',
    title: 'Laukaz Vitality Bind',
    traditionTag: 'Fløksand & Lindholm Charm Formula',
    historicalBasis:
      'Links the opening phonemes of "laukaz" (leek/prosperity) and "alu", historically inscribed on bone knives and amulets for preservation and fertility.',
    traditionalMeaning:
      'Adaptive renewal, flourishing health, and intuitive guidance that remains articulate under change.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'ehwaz',
    secondaryId: 'raidho',
    ligaturePhonetic: 'er',
    title: 'Ek Erilar Formula',
    traditionTag: 'Kragehul & Järsberg Runemaster Signature',
    historicalBasis:
      'Reflects the classic Proto-Norse inscription formula "ek erilar" identifying a skilled runic carver and ritual specialist.',
    traditionalMeaning:
      'Synchronized momentum, trusted partnership in motion, and disciplined mastery of timing and route.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'fehu',
    secondaryId: 'othala',
    ligaturePhonetic: 'fo',
    title: 'Circulating & Enduring Wealth',
    traditionTag: 'Traditional Binary Polarity Pairing',
    historicalBasis:
      'Joins the first rune of the futhark (Fehu, mobile herd wealth) with the twenty-fourth (Othala, ancestral homestead), sealing the full cycle of the 24-rune row.',
    traditionalMeaning:
      'Translating active earnings into lasting stewardship, durable foundation, and generational security.',
    recommendedFusion: 'stacked',
  },
  {
    primaryId: 'tiwaz',
    secondaryId: 'algiz',
    ligaturePhonetic: 'tz',
    title: 'Spear & Elk Sanctuary',
    traditionTag: 'Traditional Martial-Protective Ligature',
    historicalBasis:
      'Fuses two central-stave vertical runes from Tyr’s and Heimdall’s Ættir along one unbroken upright shaft, forming a classic single-axis protective stave.',
    traditionalMeaning:
      'Alert boundary defense guided by principled honor, steady courage, and unwavering vigilance.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'algiz',
    secondaryId: 'othala',
    ligaturePhonetic: 'zo',
    title: 'Warded Homestead',
    traditionTag: 'Traditional Hearth & Boundary Ward',
    historicalBasis:
      'Pairs the upward-branching protective antlers of Algiz over or within the diamond enclosure of Othala.',
    traditionalMeaning:
      'Protecting household integrity, creative craft, and inherited wisdom against external disruption.',
    recommendedFusion: 'stacked',
  },
  {
    primaryId: 'thurisaz',
    secondaryId: 'algiz',
    ligaturePhonetic: 'thz',
    title: 'Thorn & Shield Ward',
    traditionTag: 'Traditional Active-Passive Defense',
    historicalBasis:
      'Combines two central-stave runes whose branches project cleanly without cluttering the lower shaft, common in Nordic boundary staves.',
    traditionalMeaning:
      'Active deterrence paired with alert awareness—clearing obstacles while guarding core boundaries.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'sowilo',
    secondaryId: 'tiwaz',
    ligaturePhonetic: 'st',
    title: 'Solar Victory Axis',
    traditionTag: 'Traditional Triumph & Clarity Bind',
    historicalBasis:
      'Draws on the Old Norse rune poem pairings of Týr (unfailing guiding star/justice) and Sól (radiant light and shield of the clouds).',
    traditionalMeaning:
      'Principled victory illuminated by clear purpose, resolute focus, and confidence grounded in fair action.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'kenaz',
    secondaryId: 'ansuz',
    ligaturePhonetic: 'ka',
    title: 'Illuminated Speech & Craft',
    traditionTag: 'Traditional Skaldic & Artisan Bind',
    historicalBasis:
      'Links Kenaz (the forge-torch of skill) with Ansuz (Odinic breath and poetic inspiration) along an open chevron-stave junction.',
    traditionalMeaning:
      'Technical mastery expressed with eloquence, sharp insight, and teaching or communication that clarifies.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'berkano',
    secondaryId: 'ingwaz',
    ligaturePhonetic: 'bi',
    title: 'Gestation & Living Seed',
    traditionTag: 'Traditional Fertility & Renewal Bind',
    historicalBasis:
      'Joins the birch-mother emblem of renewal (Berkano) with the enclosed seed of Ing (Ingwaz) in an unbroken central-vertical symmetry.',
    traditionalMeaning:
      'Patient incubation of new work, gentle regeneration, and ripening hidden potential into form.',
    recommendedFusion: 'stacked',
  },
  {
    primaryId: 'wunjo',
    secondaryId: 'gebo',
    ligaturePhonetic: 'wg',
    title: 'Fellowship & Exchange',
    traditionTag: 'Traditional Harmony & Alliance Bind',
    historicalBasis:
      'Pairs Wunjo (clan harmony, banner of joy) with Gebo (sacred gift exchange) reflecting Old Germanic reciprocity customs.',
    traditionalMeaning:
      'Constructive morale, balanced alliances, and shared satisfaction where every party thrives.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'isa',
    secondaryId: 'hagalaz',
    ligaturePhonetic: 'ih',
    title: 'Crystalline Stillness',
    traditionTag: 'Traditional Containment & Reset Bind',
    historicalBasis:
      'Anchors Hagalaz (the hail-seed of disruption) onto the pure vertical pillar of Isa, stabilizing volatile change.',
    traditionalMeaning:
      'Calm composure amid upheaval—preserving core structure while letting fragile habits fall away.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'nauthiz',
    secondaryId: 'sowilo',
    ligaturePhonetic: 'ns',
    title: 'Need-Fire & Breakthrough',
    traditionTag: 'Traditional Friction-to-Light Bind',
    historicalBasis:
      'Echoes the Germanic "need-fire" (nauthiz) struck by friction to ignite the purifying warmth of Sowilo.',
    traditionalMeaning:
      'Forging clarity and triumph out of constraint, discipline, and resourcefulness under pressure.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'raidho',
    secondaryId: 'ehwaz',
    ligaturePhonetic: 're',
    title: 'Wayfarer’s Cadence',
    traditionTag: 'Traditional Passage & Travel Bind',
    historicalBasis:
      'Unites the chariot/route rune Raidho with the swift steed Ehwaz, historically invoked for safe overland and sea journeys.',
    traditionalMeaning:
      'Steady progress, reliable companions along the road, and harmonious pacing toward a distant goal.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'fehu',
    secondaryId: 'jera',
    ligaturePhonetic: 'fj',
    title: 'Compound Harvest',
    traditionTag: 'Traditional Seasonal Prosperity Bind',
    historicalBasis:
      'Connects initial mobile capital (Fehu) with the turning wheel of the agricultural year (Jera).',
    traditionalMeaning:
      'Sustained prosperity earned through patient cycles, reliable rhythm, and compounding effort.',
    recommendedFusion: 'stacked',
  },
  {
    primaryId: 'eihwaz',
    secondaryId: 'algiz',
    ligaturePhonetic: 'ez',
    title: 'Yew Spine & Watchtower',
    traditionTag: 'Traditional Axis Mundi Ward',
    historicalBasis:
      'Overlays the evergreen yew axis of Eihwaz onto Algiz’s upright stave, joining deep vertical roots with upward vigilance.',
    traditionalMeaning:
      'Deep-rooted endurance and quiet resilience that keeps watch across long seasons of transition.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'dagaz',
    secondaryId: 'sowilo',
    ligaturePhonetic: 'ds',
    title: 'Daybreak & High Sun',
    traditionTag: 'Traditional Threshold Illumination',
    historicalBasis:
      'Unites two rotationally symmetrical runes of light—the liminal dawn hourglass (Dagaz) and noon solar bolt (Sowilo).',
    traditionalMeaning:
      'Swift clarity at a turning point, awakening out of stagnation into decisive momentum.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'perthro',
    secondaryId: 'ansuz',
    ligaturePhonetic: 'pa',
    title: 'Oracle & Counsel',
    traditionTag: 'Traditional Divinatory Ligature',
    historicalBasis:
      'Fuses the lot-cup of chance and wyrd (Perthro) with Ansuz’s inspired voice along a shared left vertical stave.',
    traditionalMeaning:
      'Seeing true patterns beneath uncertainty and articulating wise counsel before committing to risk.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'mannaz',
    secondaryId: 'ansuz',
    ligaturePhonetic: 'ma',
    title: 'Mind & Breath',
    traditionTag: 'Traditional Counsel & Community Bind',
    historicalBasis:
      'Embeds the articulate voice of Ansuz inside the twin-pillar symmetry of Mannaz (humankind and intellect).',
    traditionalMeaning:
      'Honest self-reflection, collaborative intelligence, and clear communication within a community.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'uruz',
    secondaryId: 'tiwaz',
    ligaturePhonetic: 'ut',
    title: 'Endurance & True Aim',
    traditionTag: 'Traditional Strength-in-Order Bind',
    historicalBasis:
      'Anchors the untamed vitality of the aurochs (Uruz) onto the upright spear-shaft of Tiwaz.',
    traditionalMeaning:
      'Channeling raw stamina into disciplined, principled execution rather than scattered effort.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'laguz',
    secondaryId: 'berkano',
    ligaturePhonetic: 'lb',
    title: 'Living Waters & Birch',
    traditionTag: 'Traditional Healing & Renewal Bind',
    historicalBasis:
      'Shares one continuous vertical stave between water’s adaptive flow (Laguz) and birch’s regenerative chambers (Berkano).',
    traditionalMeaning:
      'Gentle recovery, emotional fluency, and nourishing new growth out of patient rest.',
    recommendedFusion: 'same-stave',
  },
  {
    primaryId: 'kenaz',
    secondaryId: 'laguz',
    ligaturePhonetic: 'kl',
    title: 'Torch Upon the Current',
    traditionTag: 'Traditional Craft & Intuition Bind',
    historicalBasis:
      'Balances the element of controlled fire (Kenaz) against flowing water (Laguz) to temper precision with adaptability.',
    traditionalMeaning:
      'Creative insight guided by intuition—illuminating the path without forcing rigid outcomes.',
    recommendedFusion: 'interlocked',
  },
  {
    primaryId: 'ingwaz',
    secondaryId: 'othala',
    ligaturePhonetic: 'io',
    title: 'Sanctuary Seed',
    traditionTag: 'Traditional Hearth Closure Bind',
    historicalBasis:
      'Nests the sealed diamond of Ingwaz at the apex of Othala’s ancestral house, both derived from squared enclosures.',
    traditionalMeaning:
      'Protecting concentrated potential inside a stable home or craft until the rightful moment to emerge.',
    recommendedFusion: 'stacked',
  },
];

const CURATED_MAP = new Map<string, CuratedLigatureSpec>();
for (const item of CURATED_LIGATURES) {
  CURATED_MAP.set(`${item.primaryId}::${item.secondaryId}`, item);
}

export function getCuratedLigatureKeys(): Set<string> {
  return new Set(CURATED_MAP.keys());
}

export function getCuratedLigaturesList(): CuratedLigatureSpec[] {
  return CURATED_LIGATURES;
}

function firstKeyword(def: RuneDefinition): string {
  return def.keywords.split('·')[0]?.trim() || def.name;
}

function secondKeyword(def: RuneDefinition): string {
  const parts = def.keywords.split('·').map((s) => s.trim());
  return parts[1] ?? parts[0] ?? def.name;
}

export function getBinaryLigatureAnalysis(
  primary: RuneDefinition,
  secondary: RuneDefinition
): BinaryLigatureAnalysis {
  const key = `${primary.id}::${secondary.id}`;
  const exact = CURATED_MAP.get(key);
  const gematriaSum = primary.order + secondary.order;
  const reduction = computeReductionChain(gematriaSum);

  const bothStave = primary.hasCentralStave && secondary.hasCentralStave;
  const structuralNote =
    primary.id === secondary.id
      ? `Doubled ${primary.name} amplifies its own geometry; Stacked or Mirrored mode reveals the twin-form cadence instead of collapsing into identical strokes.`
      : bothStave
        ? `Both ${primary.name} and ${secondary.name} share a central vertical stave (x=50), fusing cleanly onto a single spine without extra clutter.`
        : primary.hasCentralStave || secondary.hasCentralStave
          ? `${primary.hasCentralStave ? primary.name : secondary.name} supplies an anchoring central spine while ${primary.hasCentralStave ? secondary.name : primary.name} weaves asymmetrical branches across it.`
          : `Neither glyph carries a central spine stave; Interlocked or Stacked fusion aligns their diagonal and enclosure geometry symmetrically.`;

  if (exact) {
    return {
      key,
      primary,
      secondary,
      isHistorical: true,
      ligaturePhonetic: exact.ligaturePhonetic,
      title: exact.title,
      traditionTag: exact.traditionTag,
      historicalBasis: exact.historicalBasis,
      traditionalMeaning: exact.traditionalMeaning,
      structuralNote,
      recommendedFusion: exact.recommendedFusion,
      gematriaSum,
      reduction,
    };
  }

  // Check if reverse order is a known historical ligature so user gets useful cross-reference
  const reverseSpec = CURATED_MAP.get(`${secondary.id}::${primary.id}`);
  const recommendedFusion: LigatureFusionMode =
    primary.id === secondary.id
      ? 'mirrored'
      : bothStave
        ? 'same-stave'
        : primary.isRotationallySymmetrical || secondary.isRotationallySymmetrical
          ? 'interlocked'
          : 'stacked';

  if (primary.id === secondary.id) {
    return {
      key,
      primary,
      secondary,
      isHistorical: false,
      ligaturePhonetic: `${primary.phonetic}${primary.phonetic}`,
      title: `Geminated ${primary.name}`,
      traditionTag: 'Doubled Stave Synthesis',
      historicalBasis: `In epigraphic runic practice, doubling a glyph's sound (${primary.phonetic}-${primary.phonetic}) intensifies its core principle rather than altering polarity.`,
      traditionalMeaning: `Concentrated ${firstKeyword(primary).toLowerCase()} and reinforced ${secondKeyword(primary).toLowerCase()} — amplifying ${primary.name}'s upright current across ${primary.aett} Ætt.`,
      structuralNote,
      recommendedFusion,
      gematriaSum,
      reduction,
    };
  }

  const sameAett = primary.aett === secondary.aett;
  const historicalBasis = reverseSpec
    ? `Reversed sequence of the "${reverseSpec.title}" pairing (${secondary.name} + ${primary.name}); places ${primary.name} as the opening root and ${secondary.name} as the directing outcome.`
    : sameAett
      ? `Both runes belong to ${primary.aett} Ætt (#${primary.order} and #${secondary.order}), harmonizing two adjacent phases of the same mythic octave.`
      : `Cross-Ætt bridge linking ${primary.aett} Ætt (${primary.name}, #${primary.order}) into ${secondary.aett} Ætt (${secondary.name}, #${secondary.order}).`;

  const traditionalMeaning = `Synthesizes ${firstKeyword(primary).toLowerCase()} (${primary.name}) with ${secondKeyword(secondary).toLowerCase()} (${secondary.name}): ${primary.uprightMeaning.split(',')[0].toLowerCase()}, directed toward ${secondary.uprightMeaning.split(',')[0].toLowerCase()}.`;

  return {
    key,
    primary,
    secondary,
    isHistorical: false,
    ligaturePhonetic: `${primary.phonetic}${secondary.phonetic}`,
    title: `${primary.name} + ${secondary.name} Ligature`,
    traditionTag: sameAett ? `${primary.aett} Ætt Binary Pairing` : 'Cross-Ætt Binary Pairing',
    historicalBasis,
    traditionalMeaning,
    structuralNote,
    recommendedFusion,
    gematriaSum,
    reduction,
  };
}

export function buildBinaryLigatureRunes(
  primary: RuneDefinition,
  secondary: RuneDefinition,
  mode: LigatureFusionMode
): PlacedRune[] {
  const uidA = `lig-${primary.id}-a`;
  const uidB = `lig-${secondary.id}-b`;

  if (mode === 'same-stave') {
    return [
      {
        uid: uidA,
        runeId: primary.id,
        x: 280,
        y: 280,
        scale: 1.7,
        rotation: 0,
        flippedX: false,
        flippedY: false,
      },
      {
        uid: uidB,
        runeId: secondary.id,
        x: 280,
        y: 280,
        scale: 1.7,
        rotation: 0,
        flippedX: !secondary.hasCentralStave && primary.hasCentralStave ? false : false,
        flippedY: false,
      },
    ];
  }

  if (mode === 'stacked') {
    return [
      {
        uid: uidA,
        runeId: primary.id,
        x: 280,
        y: 200,
        scale: 1.25,
        rotation: 0,
        flippedX: false,
        flippedY: false,
      },
      {
        uid: uidB,
        runeId: secondary.id,
        x: 280,
        y: 360,
        scale: 1.25,
        rotation: 0,
        flippedX: false,
        flippedY: false,
      },
    ];
  }

  if (mode === 'mirrored') {
    return [
      {
        uid: uidA,
        runeId: primary.id,
        x: 280,
        y: 280,
        scale: 1.65,
        rotation: 0,
        flippedX: false,
        flippedY: false,
      },
      {
        uid: uidB,
        runeId: secondary.id,
        x: 280,
        y: 280,
        scale: 1.65,
        rotation: 0,
        flippedX: true,
        flippedY: false,
      },
    ];
  }

  // 'interlocked' — balanced concentric proportions with subtle offset
  return [
    {
      uid: uidA,
      runeId: primary.id,
      x: 280,
      y: 260,
      scale: 1.75,
      rotation: 0,
      flippedX: false,
      flippedY: false,
    },
    {
      uid: uidB,
      runeId: secondary.id,
      x: 280,
      y: 300,
      scale: 1.35,
      rotation: 0,
      flippedX: false,
      flippedY: false,
    },
  ];
}

export function findRuneByIdOrDefault(id: string, fallbackIndex: number): RuneDefinition {
  return RUNE_MAP[id] ?? ELDER_FUTHARK[fallbackIndex] ?? ELDER_FUTHARK[0];
}
