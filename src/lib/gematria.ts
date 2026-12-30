import {
  AETT_ORDER,
  ELDER_FUTHARK,
  RUNE_MAP,
  type AettName,
  type RuneDefinition,
} from '../data/elderFuthark';
import { isRuneMerkstave, normalizeAngle, type PlacedRune } from '../types/forge';

export type GematriaSystem = 'ordinal' | 'reverse' | 'aettic';

export interface GematriaSystemMeta {
  id: GematriaSystem;
  label: string;
  shortLabel: string;
  rangeNote: string;
  description: string;
}

export const GEMATRIA_SYSTEMS: GematriaSystemMeta[] = [
  {
    id: 'ordinal',
    label: 'Ordinal (1–24)',
    shortLabel: 'Ordinal',
    rangeNote: 'Fehu = 1 … Othala = 24',
    description: 'Standard sequential Elder Futhark numbering across all three Ættir.',
  },
  {
    id: 'reverse',
    label: 'Reverse (24–1)',
    shortLabel: 'Reverse',
    rangeNote: 'Fehu = 24 … Othala = 1',
    description: 'Mirrored counter-sequence emphasizing completion back toward origin.',
  },
  {
    id: 'aettic',
    label: 'Ætt Pos (1–8)',
    shortLabel: 'Ætt Pos',
    rangeNote: 'Cyclical 1–8 per Ætt',
    description: 'Position within each eight-rune Ætt, highlighting octadic harmonics.',
  },
];

export type RunePolarity = 'upright' | 'merkstave' | 'oblique' | 'symmetrical';

export interface NumerologyCorrespondence {
  number: number;
  title: string;
  keywords: string;
  description: string;
  runicEcho: string;
  isMaster?: boolean;
}

export const NUMEROLOGY_CORRESPONDENCES: Record<number, NumerologyCorrespondence> = {
  1: {
    number: 1,
    title: 'Primal Axis',
    keywords: 'Origin · Will · Singularity',
    description:
      'Concentrated singular intent, decisive initiation, and the vertical spark from which form unfolds.',
    runicEcho: 'Fehu seed & Isa spine',
  },
  2: {
    number: 2,
    title: 'Polarity & Exchange',
    keywords: 'Duality · Balance · Threshold',
    description:
      'Dynamic tension between opposites, mirrored symmetry, and reciprocal energy between two forces.',
    runicEcho: 'Uruz force & Gebo bond',
  },
  3: {
    number: 3,
    title: 'The Triad',
    keywords: 'Catalyst · Growth · Expression',
    description:
      'The three Ættir and three Norns (Urd, Verdandi, Skuld): creative momentum turning intent into trajectory.',
    runicEcho: 'Thurisaz & threefold weave',
  },
  4: {
    number: 4,
    title: 'Foundation',
    keywords: 'Order · Structure · Stability',
    description:
      'Four cardinal directions anchoring breath, signal, and architecture into durable, disciplined form.',
    runicEcho: 'Ansuz & Othala ground',
  },
  5: {
    number: 5,
    title: 'Kinetic Journey',
    keywords: 'Motion · Rhythm · Adaptation',
    description:
      'Active progression through shifting conditions, calibrating timing, travel, and constructive friction.',
    runicEcho: 'Raidho cadence',
  },
  6: {
    number: 6,
    title: 'Craft & Harmony',
    keywords: 'Alignment · Illumination · Care',
    description:
      'Controlled creative fire uniting material craft with clarity, warmth, and relational equilibrium.',
    runicEcho: 'Kenaz torch',
  },
  7: {
    number: 7,
    title: 'Sacred Equilibrium',
    keywords: 'Mystery · Alliance · Reflection',
    description:
      'Inward discernment paired with trusted exchange—seeing beneath surface patterns before committing.',
    runicEcho: 'Gebo cross & Perthro depth',
  },
  8: {
    number: 8,
    title: 'Octadic Cycle',
    keywords: 'Completion · Fellowship · Power',
    description:
      'One complete Ætt of eight runes: earned harmony, cyclical rhythm, and stabilized collective resonance.',
    runicEcho: 'Wunjo & one full Ætt',
  },
  9: {
    number: 9,
    title: 'The Ninefold',
    keywords: 'Threshold · Initiation · Reset',
    description:
      'Echoing the Nine Worlds and Odin’s nine-night vigil: clearing fragile structures to distill lasting wisdom.',
    runicEcho: 'Hagalaz & Nine Worlds',
  },
  11: {
    number: 11,
    title: 'Illuminated Axis',
    keywords: 'Stillness · Clarity · Signal',
    description:
      'Master number of heightened perception—holding calm focus like an unbroken ice stave channeling insight.',
    runicEcho: 'Isa axis (reduces to 2)',
    isMaster: true,
  },
  22: {
    number: 22,
    title: 'Master Architect',
    keywords: 'Enclosure · Legacy · Potential',
    description:
      'Master number of concentrated manifestation—sealing vision inside disciplined geometry ready to unfold.',
    runicEcho: 'Ingwaz seed (reduces to 4)',
    isMaster: true,
  },
  33: {
    number: 33,
    title: 'Harmonic Synthesis',
    keywords: 'Stewardship · Integration · Guidance',
    description:
      'Master number uniting triad creation across all three Ættir into coherent, principled direction.',
    runicEcho: 'Triple Ætt echo (reduces to 6)',
    isMaster: true,
  },
};

export interface ReductionResult {
  raw: number;
  steps: number[];
  root: number;
  masterNumber: number | null;
  displayRoot: string;
  correspondence: NumerologyCorrespondence | null;
}

export interface AettCoords {
  aettIndex: 1 | 2 | 3;
  position: number;
  label: string;
}

export interface RuneGematriaEntry {
  uid: string;
  runeId: string;
  name: string;
  phonetic: string;
  aett: AettName;
  order: number;
  aettCoords: AettCoords;
  value: number;
  sharePct: number;
  rotation: number;
  flippedX: boolean;
  flippedY: boolean;
  isSymmetrical: boolean;
  polarity: RunePolarity;
  isMerkstave: boolean;
  /** Angular deviation from 0° upright in [0°, 180°]. */
  uprightDeviationDeg: number;
  /** Angular deviation from 180° Merkstave in [0°, 180°]. */
  merkstaveDeviationDeg: number;
  /** 0–100% alignment toward upright (0°). */
  uprightAlignmentPct: number;
  /** 0–100% alignment toward Merkstave (180°). */
  merkstaveAlignmentPct: number;
  /** Deviation from either vertical pole (0° or 180°), 0–100%. */
  axialAlignmentPct: number;
}

export interface AettShare {
  aett: AettName;
  count: number;
  valueSum: number;
  sharePct: number;
}

export interface RatioValue {
  left: number;
  right: number;
  label: string;
}

export interface MerkstaveComparison {
  hasMerkstave: boolean;
  hasAsymmetricalRunes: boolean;
  /** Simplified integer count ratio: upright-leaning : merkstave (asymmetrical runes). */
  countRatio: RatioValue;
  /** Simplified value-weighted ratio: upright/non-merkstave asymmetrical sum : merkstave sum. */
  valueRatio: RatioValue;
  /** All-active count ratio comparing non-inverted runes vs inverted Merkstave runes. */
  activeVsMerkCountRatio: RatioValue;
  uprightCount: number;
  merkstaveCount: number;
  obliqueCount: number;
  symmetricalCount: number;
  uprightValueSum: number;
  merkstaveValueSum: number;
  obliqueValueSum: number;
  symmetricalValueSum: number;
  /** Average angle alignment to 0° across asymmetrical runes (0–100%). */
  uprightAlignmentPct: number;
  /** Average angle alignment to 180° across asymmetrical runes (0–100%). */
  merkstaveAlignmentPct: number;
  /** Gematria-weighted alignment to 0° across asymmetrical runes (0–100%). */
  weightedUprightPct: number;
  /** Gematria-weighted alignment to 180° across asymmetrical runes (0–100%). */
  weightedMerkstavePct: number;
  /** Average vertical axis fidelity (0° or 180°) across ALL active runes (0–100%). */
  verticalAxisPct: number;
  /** Share of total gematria sum carried by rotationally symmetrical (Merkstave-immune) runes. */
  symmetricalSharePct: number;
  /** Upright % minus Merkstave % (range -100% to +100%). */
  netPolarityDelta: number;
  /** Share of asymmetrical gematria sum held by Merkstave-inverted runes (0–100%). */
  merkstaveWeightSharePct: number;
  /** Reduction of active Merkstave rune values (null if none are inverted). */
  merkstaveReduction: ReductionResult | null;
  /** Resonance rune for the Merkstave sum (null if none). */
  merkstaveResonanceRune: RuneDefinition | null;
  /** Reduction of upright/symmetrical non-Merkstave rune values. */
  uprightReduction: ReductionResult | null;
  /** Count of runes with vertical mirror enabled (flagged as visual reflection note). */
  flippedYCount: number;
  /** Count of active runes centered cleanly on x=280 spine. */
  spineAlignedCount: number;
  spineAlignedPct: number;
  status: 'pure-upright' | 'balanced-tension' | 'merkstave-dominant' | 'symmetrical-only' | 'oblique-tilt' | 'empty';
  verdictLabel: string;
  verdictSummary: string;
}

export interface GematriaReport {
  system: GematriaSystem;
  activeCount: number;
  hiddenCount: number;
  entries: RuneGematriaEntry[];
  rawSum: number;
  reduction: ReductionResult;
  resonanceRune: RuneDefinition | null;
  aettBreakdown: AettShare[];
  dominantAett: AettName | null;
  comparison: MerkstaveComparison;
}

const MASTER_NUMBERS = new Set([11, 22, 33]);

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyRatio(left: number, right: number): RatioValue {
  const a = Math.max(0, Math.round(left));
  const b = Math.max(0, Math.round(right));
  if (a === 0 && b === 0) return { left: 0, right: 0, label: '0 : 0' };
  if (a === 0) return { left: 0, right: 1, label: '0 : 1' };
  if (b === 0) return { left: 1, right: 0, label: '1 : 0' };
  const divisor = gcd(a, b);
  const sl = a / divisor;
  const sr = b / divisor;
  return { left: sl, right: sr, label: `${sl} : ${sr}` };
}

export function getAettCoords(order: number): AettCoords {
  const clamped = Math.max(1, Math.min(24, order));
  const aettIndex = (Math.floor((clamped - 1) / 8) + 1) as 1 | 2 | 3;
  const position = ((clamped - 1) % 8) + 1;
  return { aettIndex, position, label: `${aettIndex}:${position}` };
}

export function getRuneValue(order: number, system: GematriaSystem): number {
  const clamped = Math.max(1, Math.min(24, order));
  if (system === 'reverse') return 25 - clamped;
  if (system === 'aettic') return ((clamped - 1) % 8) + 1;
  return clamped;
}

function sumDigits(n: number): number {
  return String(Math.abs(Math.round(n)))
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

export function computeReductionChain(rawSum: number): ReductionResult {
  const raw = Math.max(0, Math.round(rawSum));
  if (raw === 0) {
    return {
      raw: 0,
      steps: [],
      root: 0,
      masterNumber: null,
      displayRoot: '0',
      correspondence: null,
    };
  }

  const steps: number[] = [];
  let current = raw;
  let masterNumber: number | null = MASTER_NUMBERS.has(current) ? current : null;

  while (current > 9) {
    current = sumDigits(current);
    steps.push(current);
    if (masterNumber === null && MASTER_NUMBERS.has(current)) {
      masterNumber = current;
    }
  }

  const root = current;
  const correspondence =
    (masterNumber !== null ? NUMEROLOGY_CORRESPONDENCES[masterNumber] : null) ??
    NUMEROLOGY_CORRESPONDENCES[root] ??
    null;

  const displayRoot = masterNumber !== null ? `${masterNumber}/${root}` : String(root);

  return {
    raw,
    steps,
    root,
    masterNumber,
    displayRoot,
    correspondence,
  };
}

export function getResonanceRune(value: number): RuneDefinition | null {
  const n = Math.round(value);
  if (n <= 0) return null;
  const targetOrder = ((n - 1) % 24) + 1;
  return ELDER_FUTHARK.find((r) => r.order === targetOrder) ?? null;
}

export function analyzeGematria(
  runes: PlacedRune[],
  system: GematriaSystem = 'ordinal'
): GematriaReport {
  const visible = runes.filter((r) => !r.hidden);
  const hiddenCount = runes.length - visible.length;

  const rawEntries: Array<Omit<RuneGematriaEntry, 'sharePct'>> = [];
  let rawSum = 0;

  for (const placed of visible) {
    const def = RUNE_MAP[placed.runeId];
    if (!def) continue;

    const value = getRuneValue(def.order, system);
    rawSum += value;

    const norm = normalizeAngle(placed.rotation);
    const uprightDeviationDeg = Math.min(norm, 360 - norm);
    const merkstaveDeviationDeg = Math.abs(norm - 180);
    const uprightAlignmentPct = ((180 - uprightDeviationDeg) / 180) * 100;
    const merkstaveAlignmentPct = ((180 - merkstaveDeviationDeg) / 180) * 100;
    const axialDev = Math.min(uprightDeviationDeg, merkstaveDeviationDeg); // 0..90
    const axialAlignmentPct = ((90 - axialDev) / 90) * 100;

    const merk = isRuneMerkstave(placed.rotation, def.isRotationallySymmetrical);

    let polarity: RunePolarity = 'upright';
    if (def.isRotationallySymmetrical) {
      polarity = 'symmetrical';
    } else if (merk) {
      polarity = 'merkstave';
    } else if (uprightDeviationDeg > 75) {
      polarity = 'oblique';
    }

    rawEntries.push({
      uid: placed.uid,
      runeId: def.id,
      name: def.name,
      phonetic: def.phonetic,
      aett: def.aett,
      order: def.order,
      aettCoords: getAettCoords(def.order),
      value,
      rotation: Math.round(norm),
      flippedX: placed.flippedX,
      flippedY: placed.flippedY,
      isSymmetrical: def.isRotationallySymmetrical,
      polarity,
      isMerkstave: merk,
      uprightDeviationDeg: Math.round(uprightDeviationDeg),
      merkstaveDeviationDeg: Math.round(merkstaveDeviationDeg),
      uprightAlignmentPct: Math.round(uprightAlignmentPct),
      merkstaveAlignmentPct: Math.round(merkstaveAlignmentPct),
      axialAlignmentPct: Math.round(axialAlignmentPct),
    });
  }

  const entries: RuneGematriaEntry[] = rawEntries.map((item) => ({
    ...item,
    sharePct: rawSum > 0 ? Math.round((item.value / rawSum) * 1000) / 10 : 0,
  }));

  const reduction = computeReductionChain(rawSum);
  const resonanceRune = getResonanceRune(rawSum);

  // Ætt distribution
  const aettTotals: Record<AettName, { count: number; valueSum: number }> = {
    "Freyr's": { count: 0, valueSum: 0 },
    "Heimdall's": { count: 0, valueSum: 0 },
    "Tyr's": { count: 0, valueSum: 0 },
  };
  for (const e of entries) {
    aettTotals[e.aett].count += 1;
    aettTotals[e.aett].valueSum += e.value;
  }
  const aettBreakdown: AettShare[] = AETT_ORDER.map((aett) => ({
    aett,
    count: aettTotals[aett].count,
    valueSum: aettTotals[aett].valueSum,
    sharePct: rawSum > 0 ? Math.round((aettTotals[aett].valueSum / rawSum) * 100) : 0,
  }));

  let dominantAett: AettName | null = null;
  let maxAettVal = 0;
  for (const item of aettBreakdown) {
    if (item.valueSum > maxAettVal) {
      maxAettVal = item.valueSum;
      dominantAett = item.aett;
    }
  }

  // Alignment & Merkstave comparison
  const asym = entries.filter((e) => !e.isSymmetrical);
  const uprightItems = asym.filter((e) => e.polarity === 'upright');
  const merkItems = asym.filter((e) => e.polarity === 'merkstave');
  const obliqueItems = asym.filter((e) => e.polarity === 'oblique');
  const symItems = entries.filter((e) => e.isSymmetrical);

  const uprightValueSum = uprightItems.reduce((s, e) => s + e.value, 0);
  const merkstaveValueSum = merkItems.reduce((s, e) => s + e.value, 0);
  const obliqueValueSum = obliqueItems.reduce((s, e) => s + e.value, 0);
  const symmetricalValueSum = symItems.reduce((s, e) => s + e.value, 0);
  const asymValueTotal = uprightValueSum + merkstaveValueSum + obliqueValueSum;

  const hasMerkstave = merkItems.length > 0;
  const hasAsymmetricalRunes = asym.length > 0;

  const uprightAlignmentPct = hasAsymmetricalRunes
    ? Math.round(
        asym.reduce((s, e) => s + e.uprightAlignmentPct, 0) / asym.length
      )
    : 100;
  const merkstaveAlignmentPct = hasAsymmetricalRunes
    ? Math.round(
        asym.reduce((s, e) => s + e.merkstaveAlignmentPct, 0) / asym.length
      )
    : 0;

  const weightedUprightPct =
    asymValueTotal > 0
      ? Math.round(
          asym.reduce((s, e) => s + e.uprightAlignmentPct * e.value, 0) / asymValueTotal
        )
      : hasAsymmetricalRunes
        ? uprightAlignmentPct
        : 100;
  const weightedMerkstavePct =
    asymValueTotal > 0
      ? Math.round(
          asym.reduce((s, e) => s + e.merkstaveAlignmentPct * e.value, 0) / asymValueTotal
        )
      : 0;

  const verticalAxisPct =
    entries.length > 0
      ? Math.round(entries.reduce((s, e) => s + e.axialAlignmentPct, 0) / entries.length)
      : 0;

  const symmetricalSharePct =
    rawSum > 0 ? Math.round((symmetricalValueSum / rawSum) * 100) : 0;
  const netPolarityDelta = hasAsymmetricalRunes
    ? weightedUprightPct - weightedMerkstavePct
    : 0;
  const merkstaveWeightSharePct =
    asymValueTotal > 0 ? Math.round((merkstaveValueSum / asymValueTotal) * 100) : 0;

  const flippedYCount = entries.filter((e) => e.flippedY).length;
  const spineAlignedCount = visible.filter((r) => Math.abs(r.x - 280) <= 2).length;
  const spineAlignedPct =
    visible.length > 0 ? Math.round((spineAlignedCount / visible.length) * 100) : 0;

  const nonMerkActiveCount = uprightItems.length + obliqueItems.length + symItems.length;
  const countRatio = simplifyRatio(uprightItems.length, merkItems.length);
  const valueRatio = simplifyRatio(uprightValueSum, merkstaveValueSum);
  const activeVsMerkCountRatio = simplifyRatio(nonMerkActiveCount, merkItems.length);

  const merkstaveReduction =
    merkstaveValueSum > 0 ? computeReductionChain(merkstaveValueSum) : null;
  const merkstaveResonanceRune =
    merkstaveValueSum > 0 ? getResonanceRune(merkstaveValueSum) : null;

  const uprightAndSymSum = uprightValueSum + symmetricalValueSum;
  const uprightReduction =
    uprightAndSymSum > 0 ? computeReductionChain(uprightAndSymSum) : null;

  let status: MerkstaveComparison['status'] = 'empty';
  let verdictLabel = 'No Active Runes';
  let verdictSummary = 'Place runes on the forge canvas to compute gematria and alignment.';

  if (entries.length > 0) {
    if (!hasAsymmetricalRunes) {
      status = 'symmetrical-only';
      verdictLabel = 'Merkstave-Immune Composition';
      verdictSummary =
        'All active glyphs are rotationally symmetrical; inverting them preserves their upright form with zero Merkstave polarity.';
    } else if (!hasMerkstave && obliqueItems.length === 0) {
      status = 'pure-upright';
      verdictLabel = 'Upright Alignment · No Merkstave';
      verdictSummary =
        symItems.length > 0
          ? `All ${asym.length} polar rune${asym.length > 1 ? 's' : ''} align upright alongside ${symItems.length} symmetrical stabilizer${symItems.length > 1 ? 's' : ''}.`
          : `All ${asym.length} active rune${asym.length > 1 ? 's' : ''} align upright with zero Merkstave inversion.`;
    } else if (!hasMerkstave && obliqueItems.length > 0) {
      status = 'oblique-tilt';
      verdictLabel = 'Oblique Tilt · No Full Merkstave';
      verdictSummary = `${obliqueItems.length} rune${obliqueItems.length > 1 ? 's sit' : ' sits'} tilted between upright and inverted poles without crossing the ±15° Merkstave threshold.`;
    } else if (weightedMerkstavePct > weightedUprightPct) {
      status = 'merkstave-dominant';
      verdictLabel = 'Merkstave Dominant';
      verdictSummary = `Inverted orientation carries ${merkstaveWeightSharePct}% of asymmetrical gematria weight (${weightedMerkstavePct}% Merkstave vs. ${weightedUprightPct}% upright alignment).`;
    } else {
      status = 'balanced-tension';
      verdictLabel = 'Active Upright / Merkstave Tension';
      verdictSummary = `Composition pairs upright weight (${uprightValueSum}) against Merkstave inversion (${merkstaveValueSum}), creating deliberate polarity contrast.`;
    }
  }

  return {
    system,
    activeCount: entries.length,
    hiddenCount,
    entries,
    rawSum,
    reduction,
    resonanceRune,
    aettBreakdown,
    dominantAett,
    comparison: {
      hasMerkstave,
      hasAsymmetricalRunes,
      countRatio,
      valueRatio,
      activeVsMerkCountRatio,
      uprightCount: uprightItems.length,
      merkstaveCount: merkItems.length,
      obliqueCount: obliqueItems.length,
      symmetricalCount: symItems.length,
      uprightValueSum,
      merkstaveValueSum,
      obliqueValueSum,
      symmetricalValueSum,
      uprightAlignmentPct,
      merkstaveAlignmentPct,
      weightedUprightPct,
      weightedMerkstavePct,
      verticalAxisPct,
      symmetricalSharePct,
      netPolarityDelta,
      merkstaveWeightSharePct,
      merkstaveReduction,
      merkstaveResonanceRune,
      uprightReduction,
      flippedYCount,
      spineAlignedCount,
      spineAlignedPct,
      status,
      verdictLabel,
      verdictSummary,
    },
  };
}

export function formatGematriaReportText(report: GematriaReport): string {
  const sysMeta =
    GEMATRIA_SYSTEMS.find((s) => s.id === report.system) ?? GEMATRIA_SYSTEMS[0];
  if (report.activeCount === 0) {
    return 'Bind-Rune Gematria: No active runes on canvas.';
  }

  const chain =
    report.reduction.steps.length > 0
      ? `${report.rawSum} -> ${report.reduction.steps.join(' -> ')}`
      : `${report.rawSum}`;
  const runeList = report.entries
    .map((e) => `${e.name} (${e.value}, ${e.rotation}° ${e.polarity})`)
    .join(', ');

  const c = report.comparison;
  const lines = [
    `Bind-Rune Gematria [${sysMeta.label}]`,
    `Active Runes: ${runeList}`,
    `Total Sum: ${chain} (Root: ${report.reduction.displayRoot}${report.reduction.correspondence ? ` — ${report.reduction.correspondence.title}` : ''})`,
    report.resonanceRune
      ? `Mod-24 Resonance Rune: ${report.resonanceRune.name} (#${report.resonanceRune.order})`
      : '',
    `Alignment Verdict: ${c.verdictLabel}`,
    `Upright vs Merkstave Count Ratio: ${c.countRatio.label} (Value Ratio: ${c.valueRatio.label})`,
    `Weighted Alignment: ${c.weightedUprightPct}% Upright vs ${c.weightedMerkstavePct}% Merkstave (Vertical Axis: ${c.verticalAxisPct}%)`,
    c.hasMerkstave && c.merkstaveReduction
      ? `Active Merkstave Sum: ${c.merkstaveValueSum} -> ${c.merkstaveReduction.displayRoot}${c.merkstaveResonanceRune ? ` (${c.merkstaveResonanceRune.name})` : ''}`
      : 'Active Merkstave Sum: 0 (None)',
  ].filter(Boolean);

  return lines.join('\n');
}
