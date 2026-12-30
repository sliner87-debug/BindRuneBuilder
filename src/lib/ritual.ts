import { RUNE_MAP, type AettName } from '../data/elderFuthark';
import type { GematriaReport } from './gematria';
import type { GeometryReport } from './geometry';
import {
  isRuneMerkstave,
  normalizeAngle,
  type FrameConfig,
  type PlacedRune,
} from '../types/forge';

export type PlanetName =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn';

export type LunarPhaseId =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';

export interface LunarCycleInfo {
  ageDays: number;
  cycleDays: number;
  illuminationPct: number;
  phaseFraction: number;
  phaseId: LunarPhaseId;
  phaseName: string;
  isWaxing: boolean;
  daysToNew: number;
  daysToFirstQuarter: number;
  daysToFull: number;
  daysToLastQuarter: number;
}

export interface PlanetaryHourSlot {
  index: number; // 0..23
  period: 'Day' | 'Night';
  hourOfPeriod: number; // 1..12
  planet: PlanetName;
  startTimeLabel: string;
  endTimeLabel: string;
  isCurrent: boolean;
  isRecommended: boolean;
}

export interface PlanetaryCorrespondence {
  planet: PlanetName;
  dayName: string;
  dayIndex: number; // 0=Sun..6=Sat
  metal: string;
  incense: string;
  element: string;
  domainNote: string;
}

export interface RitualConsecrationStep {
  stepNumber: number;
  title: string;
  instruction: string;
  detail: string;
}

export interface TalismanRitualPlan {
  generatedForDate: string;
  runeNames: string[];
  phoneticChant: string;
  intentionText: string;
  mediumSuggestion: string;
  cardinalDirection: string;
  primaryPlanet: PlanetaryCorrespondence;
  secondaryPlanet: PlanetaryCorrespondence;
  recommendedLunarWindow: string;
  recommendedLunarPhases: LunarPhaseId[];
  lunarAlignmentStatus: 'optimal' | 'favorable' | 'wait';
  lunarAlignmentNote: string;
  lunarCycle: LunarCycleInfo;
  dayRuler: PlanetName;
  currentHourPlanet: PlanetName;
  isCurrentHourAligned: boolean;
  nextAlignedHour: PlanetaryHourSlot | null;
  planetaryHours: PlanetaryHourSlot[];
  consecrationSteps: RitualConsecrationStep[];
}

const SYNODIC_MONTH = 29.53058867;
// Reference New Moon: 2000-01-06 18:14 UTC (JD 2451550.25972)
const REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

const CHALDEAN_ORDER: PlanetName[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
];

const DAY_RULERS: PlanetName[] = [
  'Sun', // Sunday (0)
  'Moon', // Monday (1)
  'Mars', // Tuesday (2)
  'Mercury', // Wednesday (3)
  'Jupiter', // Thursday (4)
  'Venus', // Friday (5)
  'Saturn', // Saturday (6)
];

export const PLANET_CORRESPONDENCES: Record<PlanetName, PlanetaryCorrespondence> = {
  Sun: {
    planet: 'Sun',
    dayName: 'Sunday',
    dayIndex: 0,
    metal: 'Gold or Polished Brass',
    incense: 'Frankincense & Laurel',
    element: 'Fire / Illumination',
    domainNote: 'Clarity, solar vitality, leadership, and decisive victory.',
  },
  Moon: {
    planet: 'Moon',
    dayName: 'Monday',
    dayIndex: 1,
    metal: 'Silver or Moonstone',
    incense: 'Mugwort & White Sage',
    element: 'Water / Intuition',
    domainNote: 'Intuitive foresight, cyclic endurance, dreams, and quiet sanctuary.',
  },
  Mars: {
    planet: 'Mars',
    dayName: 'Tuesday',
    dayIndex: 2,
    metal: 'Forged Iron or Steel',
    incense: 'Pine Resin & Dragon’s Blood',
    element: 'Fire / Kinetic Force',
    domainNote: 'Courage, boundary defense, principled action, and breaking inertia.',
  },
  Mercury: {
    planet: 'Mercury',
    dayName: 'Wednesday',
    dayIndex: 3,
    metal: 'Copper or Quicksilver Glass',
    incense: 'Juniper & Lavender',
    element: 'Air / Signal',
    domainNote: 'Craft mastery, clear articulation, travel cadence, and insight.',
  },
  Jupiter: {
    planet: 'Jupiter',
    dayName: 'Thursday',
    dayIndex: 4,
    metal: 'Tin, Bronze, or Oak Wood',
    incense: 'Cedarwood & Clove',
    element: 'Air & Earth / Expansion',
    domainNote: 'Sustained abundance, fair harvest, heritage, and wise stewardship.',
  },
  Venus: {
    planet: 'Venus',
    dayName: 'Friday',
    dayIndex: 5,
    metal: 'Copper or Rose Quartz',
    incense: 'Birch Bark & Rose',
    element: 'Water & Earth / Harmony',
    domainNote: 'Reciprocal alliance, fellowship, creative renewal, and equilibrium.',
  },
  Saturn: {
    planet: 'Saturn',
    dayName: 'Saturday',
    dayIndex: 6,
    metal: 'Lead, Slate, or Obsidian',
    incense: 'Myrrh & Cypress',
    element: 'Earth / Structure',
    domainNote: 'Structural endurance, shadow integration, resets, and lasting form.',
  },
};

const RUNE_PLANET_AFFINITY: Record<string, PlanetName> = {
  fehu: 'Jupiter',
  uruz: 'Mars',
  thurisaz: 'Mars',
  ansuz: 'Mercury',
  raidho: 'Mercury',
  kenaz: 'Sun',
  gebo: 'Venus',
  wunjo: 'Venus',
  hagalaz: 'Saturn',
  nauthiz: 'Saturn',
  isa: 'Saturn',
  jera: 'Jupiter',
  eihwaz: 'Saturn',
  perthro: 'Moon',
  algiz: 'Mars',
  sowilo: 'Sun',
  tiwaz: 'Mars',
  berkano: 'Moon',
  ehwaz: 'Mercury',
  mannaz: 'Mercury',
  laguz: 'Moon',
  ingwaz: 'Venus',
  dagaz: 'Sun',
  othala: 'Jupiter',
};

const AETT_ELEMENT_MEDIUM: Record<
  AettName,
  { medium: string; direction: string; invocationTone: string }
> = {
  "Freyr's": {
    medium: 'Seasoned ash or oak stave, copper plate, or heavy cream parchment',
    direction: 'East (Dawn & Initiation)',
    invocationTone: 'generative vitality, mobile abundance, and outward clarity',
  },
  "Heimdall's": {
    medium: 'Carved dark slate, obsidian tile, yew wood, or forged iron',
    direction: 'North (Watchtower & Axis)',
    invocationTone: 'vigilant protection, endurance through cycles, and keen discernment',
  },
  "Tyr's": {
    medium: 'Birch stave, brushed bronze, or stone inscribed with iron-gall ink',
    direction: 'South / Zenith (Law & Synthesis)',
    invocationTone: 'principled stewardship, harmonious community, and durable legacy',
  },
};

export function computeLunarCycle(date: Date): LunarCycleInfo {
  const diffDays = (date.getTime() - REF_NEW_MOON_MS) / 86_400_000;
  const ageDays =
    ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phaseFraction = ageDays / SYNODIC_MONTH;
  const illuminationPct = Math.round(
    ((1 - Math.cos(phaseFraction * 2 * Math.PI)) / 2) * 100
  );
  const isWaxing = phaseFraction < 0.5;

  let phaseId: LunarPhaseId = 'new';
  let phaseName = 'New Moon';

  if (ageDays < 1.845) {
    phaseId = 'new';
    phaseName = 'New Moon';
  } else if (ageDays < 5.537) {
    phaseId = 'waxing-crescent';
    phaseName = 'Waxing Crescent';
  } else if (ageDays < 9.228) {
    phaseId = 'first-quarter';
    phaseName = 'First Quarter';
  } else if (ageDays < 12.92) {
    phaseId = 'waxing-gibbous';
    phaseName = 'Waxing Gibbous';
  } else if (ageDays < 16.611) {
    phaseId = 'full';
    phaseName = 'Full Moon';
  } else if (ageDays < 20.302) {
    phaseId = 'waning-gibbous';
    phaseName = 'Waning Gibbous';
  } else if (ageDays < 23.994) {
    phaseId = 'last-quarter';
    phaseName = 'Last Quarter';
  } else if (ageDays < 27.685) {
    phaseId = 'waning-crescent';
    phaseName = 'Waning Crescent';
  } else {
    phaseId = 'new';
    phaseName = 'New Moon';
  }

  const daysUntilFraction = (targetFrac: number) => {
    const raw = (targetFrac - phaseFraction) * SYNODIC_MONTH;
    return Number((raw >= 0 ? raw : raw + SYNODIC_MONTH).toFixed(1));
  };

  return {
    ageDays: Number(ageDays.toFixed(1)),
    cycleDays: Number(SYNODIC_MONTH.toFixed(2)),
    illuminationPct,
    phaseFraction,
    phaseId,
    phaseName,
    isWaxing,
    daysToNew: daysUntilFraction(0),
    daysToFirstQuarter: daysUntilFraction(0.25),
    daysToFull: daysUntilFraction(0.5),
    daysToLastQuarter: daysUntilFraction(0.75),
  };
}

function formatClockMinutes(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * Computes all 24 Chaldean planetary hours for the local calendar date using
 * configurable daylight span (default 06:00–18:00 equinox baseline).
 */
export function computePlanetaryHours(
  date: Date,
  recommendedPlanets: Set<PlanetName>,
  sunriseHour: number = 6,
  sunsetHour: number = 18
): {
  dayRuler: PlanetName;
  currentHourPlanet: PlanetName;
  slots: PlanetaryHourSlot[];
} {
  const dayRuler = DAY_RULERS[date.getDay()];
  const startIdx = CHALDEAN_ORDER.indexOf(dayRuler);

  const sunriseMin = sunriseHour * 60;
  const sunsetMin = sunsetHour * 60;
  const daySpan = Math.max(240, sunsetMin - sunriseMin);
  const nightSpan = 1440 - daySpan;
  const dayHourLen = daySpan / 12;
  const nightHourLen = nightSpan / 12;

  const nowMin = date.getHours() * 60 + date.getMinutes();
  // Normalize into the planetary day starting at sunrise (before sunrise belongs to prior day's night)
  const effectiveNow = nowMin >= sunriseMin ? nowMin : nowMin + 1440;

  // If before sunrise, the astronomical planetary day is still yesterday's ruler
  const astronomicalDayRuler =
    nowMin >= sunriseMin
      ? dayRuler
      : DAY_RULERS[(date.getDay() + 6) % 7];
  const astroStartIdx = CHALDEAN_ORDER.indexOf(astronomicalDayRuler);

  let currentHourPlanet = astronomicalDayRuler;
  const slots: PlanetaryHourSlot[] = [];

  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const hourOfPeriod = isDay ? i + 1 : i - 11;
    const offsetStart = isDay
      ? sunriseMin + i * dayHourLen
      : sunsetMin + (i - 12) * nightHourLen;
    const offsetEnd = isDay
      ? offsetStart + dayHourLen
      : offsetStart + nightHourLen;

    const planet = CHALDEAN_ORDER[(startIdx + i) % 7];
    const astroPlanet = CHALDEAN_ORDER[(astroStartIdx + i) % 7];
    const isCurrent =
      effectiveNow >= offsetStart && effectiveNow < offsetEnd;

    if (isCurrent) {
      currentHourPlanet = astroPlanet;
    }

    slots.push({
      index: i,
      period: isDay ? 'Day' : 'Night',
      hourOfPeriod,
      planet,
      startTimeLabel: formatClockMinutes(offsetStart),
      endTimeLabel: formatClockMinutes(offsetEnd),
      isCurrent: nowMin >= sunriseMin ? isCurrent : false,
      isRecommended: recommendedPlanets.has(planet),
    });
  }

  return { dayRuler, currentHourPlanet, slots };
}

export function generateTalismanRitual(
  runes: PlacedRune[],
  frame: FrameConfig,
  intention: string,
  gematria: GematriaReport,
  geometry: GeometryReport,
  targetDate: Date = new Date()
): TalismanRitualPlan {
  const visible = runes.filter((r) => !r.hidden);
  const defs = visible
    .map((r) => ({ placed: r, def: RUNE_MAP[r.runeId] }))
    .filter((item): item is { placed: PlacedRune; def: NonNullable<typeof item.def> } =>
      Boolean(item.def)
    );

  // Tally planetary affinities weighted by rune gematria value (fallback 1)
  const planetScores: Record<PlanetName, number> = {
    Sun: 0,
    Moon: 0,
    Mars: 0,
    Mercury: 0,
    Jupiter: 0,
    Venus: 0,
    Saturn: 0,
  };

  for (const { placed, def } of defs) {
    const planet = RUNE_PLANET_AFFINITY[def.id] ?? 'Mercury';
    const entry = gematria.entries.find((e) => e.uid === placed.uid);
    const weight = entry?.value ?? def.order;
    planetScores[planet] += weight;
  }

  // Boost planet slightly from intention keywords if provided
  const lowerInt = intention.toLowerCase();
  if (/wealth|prosper|abundance|growth|harvest|success/.test(lowerInt)) {
    planetScores.Jupiter += 8;
  }
  if (/protect|ward|shield|boundar|defen|courage/.test(lowerInt)) {
    planetScores.Mars += 8;
  }
  if (/focus|clarity|communi|signal|craft|study|travel/.test(lowerInt)) {
    planetScores.Mercury += 8;
  }
  if (/love|harmoni|alliance|peace|healing|creativ/.test(lowerInt)) {
    planetScores.Venus += 8;
  }
  if (/intuition|dream|insight|mystery|calm|sleep/.test(lowerInt)) {
    planetScores.Moon += 8;
  }
  if (/ground|endur|disciplin|release|banish|stillness/.test(lowerInt)) {
    planetScores.Saturn += 8;
  }
  if (/vitality|victory|illuminat|leader|confid/.test(lowerInt)) {
    planetScores.Sun += 8;
  }

  const rankedPlanets = (Object.keys(planetScores) as PlanetName[]).sort(
    (a, b) => planetScores[b] - planetScores[a]
  );
  const primaryPlanet = PLANET_CORRESPONDENCES[rankedPlanets[0] ?? 'Sun'];
  const secondaryPlanet =
    PLANET_CORRESPONDENCES[
      rankedPlanets[1] && planetScores[rankedPlanets[1]] > 0
        ? rankedPlanets[1]
        : rankedPlanets[0] === 'Sun'
          ? 'Jupiter'
          : 'Sun'
    ];

  // Lunar recommendation based on polarity, Merkstave ratio, and dominant Ætt
  const lunarCycle = computeLunarCycle(targetDate);
  let recommendedLunarPhases: LunarPhaseId[] = [
    'waxing-crescent',
    'first-quarter',
    'waxing-gibbous',
    'full',
  ];
  let recommendedLunarWindow = 'Waxing Crescent through Full Moon';

  if (
    gematria.comparison.status === 'merkstave-dominant' ||
    /banish|release|clear|shed|unbind|end|shadow/.test(lowerInt)
  ) {
    recommendedLunarPhases = ['waning-gibbous', 'last-quarter', 'waning-crescent', 'new'];
    recommendedLunarWindow = 'Waning Moon through New Moon (Release & Shadow Work)';
  } else if (
    gematria.comparison.hasMerkstave ||
    gematria.comparison.status === 'balanced-tension'
  ) {
    recommendedLunarPhases = ['first-quarter', 'last-quarter', 'full', 'new'];
    recommendedLunarWindow = 'Quarter Moons or Syzygy (Balancing Dual Polarity)';
  } else if (
    defs.some((d) => ['perthro', 'laguz', 'ansuz', 'eihwaz'].includes(d.def.id))
  ) {
    recommendedLunarPhases = ['new', 'waxing-crescent', 'full'];
    recommendedLunarWindow = 'New Moon or Full Moon (Intuitive Threshold)';
  } else if (
    defs.some((d) => ['algiz', 'thurisaz', 'tiwaz', 'othala'].includes(d.def.id))
  ) {
    recommendedLunarPhases = ['first-quarter', 'waxing-gibbous', 'full'];
    recommendedLunarWindow = 'First Quarter to Full Moon (Fortification & Peak Charge)';
  }

  let lunarAlignmentStatus: TalismanRitualPlan['lunarAlignmentStatus'] = 'wait';
  let lunarAlignmentNote = '';
  if (recommendedLunarPhases.includes(lunarCycle.phaseId)) {
    const isPeak =
      lunarCycle.phaseId === recommendedLunarPhases[recommendedLunarPhases.length - 1] ||
      lunarCycle.phaseId === 'full' ||
      lunarCycle.phaseId === 'new';
    lunarAlignmentStatus = isPeak ? 'optimal' : 'favorable';
    lunarAlignmentNote = isPeak
      ? `${lunarCycle.phaseName} (${lunarCycle.illuminationPct}% lit) sits directly inside your peak consecration window.`
      : `${lunarCycle.phaseName} (${lunarCycle.illuminationPct}% lit) supports this talisman’s trajectory.`;
  } else {
    lunarAlignmentStatus = 'wait';
    lunarAlignmentNote = `${lunarCycle.phaseName} (${lunarCycle.illuminationPct}% lit) contrasts with the ${recommendedLunarWindow.toLowerCase()} target—consider timing consecration for ${
      recommendedLunarPhases.includes('full')
        ? `Full Moon (in ${lunarCycle.daysToFull}d)`
        : `New Moon (in ${lunarCycle.daysToNew}d)`
    }.`;
  }

  const recommendedSet = new Set<PlanetName>([
    primaryPlanet.planet,
    secondaryPlanet.planet,
  ]);
  const { dayRuler, currentHourPlanet, slots } = computePlanetaryHours(
    targetDate,
    recommendedSet
  );

  const isCurrentHourAligned = recommendedSet.has(currentHourPlanet);
  const nextAlignedHour =
    slots.find((s) => s.isRecommended && s.planet === primaryPlanet.planet) ??
    slots.find((s) => s.isRecommended) ??
    null;

  const domAett = gematria.dominantAett ?? "Heimdall's";
  const aettInfo = AETT_ELEMENT_MEDIUM[domAett];

  const runeNames = defs.map((d) => {
    const merk = isRuneMerkstave(d.placed.rotation, d.def.isRotationallySymmetrical);
    return merk ? `${d.def.name} (Merkstave)` : d.def.name;
  });

  const phoneticChant =
    defs
      .map((d) => `${d.def.pronounceSimple} (${d.def.phonetic.toUpperCase()})`)
      .join(' · ') || '—';
  const intentionText =
    intention.trim() ||
    `Channel ${aettInfo.invocationTone} into balanced manifestation.`;

  const carvingOrderText = defs
    .map((d, idx) => {
      const merk = isRuneMerkstave(d.placed.rotation, d.def.isRotationallySymmetrical);
      const normRot = Math.round(normalizeAngle(d.placed.rotation));
      const mods = [
        merk ? 'Merkstave 180°' : `${normRot}°`,
        d.placed.flippedX ? 'mirrored X' : '',
        d.placed.flippedY ? 'mirrored Y' : '',
      ]
        .filter(Boolean)
        .join(', ');
      return `${idx + 1}. ${d.def.name} (${mods})`;
    })
    .join(' → ');

  const frameStep =
    frame.shape === 'none'
      ? 'No enclosing ring is set; conclude with three firm clockwise breath passes around the outer periphery to seal the staves.'
      : `Trace the ${frame.shape} boundary ring (${frame.padding}px clearance) in one continuous ${
          lunarCycle.isWaxing ? 'clockwise' : 'counter-clockwise'
        } stroke around the completed bind-rune to contain its field.`;

  const rootNum = gematria.reduction.root || 1;
  const consecrationSteps: RitualConsecrationStep[] = [
    {
      stepNumber: 1,
      title: 'Purify Workspace & Material',
      instruction: `Face ${aettInfo.direction} during an hour of ${primaryPlanet.planet} (ideally on ${primaryPlanet.dayName}).`,
      detail: `Prepare ${aettInfo.medium} alongside ${primaryPlanet.incense.toLowerCase()} smoke or a quiet vessel of spring water to clear residual distraction.`,
    },
    {
      stepNumber: 2,
      title: 'Inscribe Staves in Layer Order',
      instruction: `Carve or draw the central vertical axis first, fusing ${geometry.sharedStaves.length} shared stave${
        geometry.sharedStaves.length === 1 ? '' : 's'
      } and ${geometry.intersections.length} crossing${
        geometry.intersections.length === 1 ? '' : 's'
      } cleanly.`,
      detail: defs.length > 0 ? `Sequence: ${carvingOrderText}.` : 'Place runes to generate sequence.',
    },
    {
      stepNumber: 3,
      title: 'Galdr & Breath Activation',
      instruction: `Voice the phonetic cadence "${phoneticChant}" ${rootNum} time${
        rootNum === 1 ? '' : 's'
      } in resonance with Gematria root ${gematria.reduction.displayRoot}.`,
      detail: `Speak your stated brief aloud over the strokes: “${intentionText}”`,
    },
    {
      stepNumber: 4,
      title: 'Boundary Seal & Anchor',
      instruction: frameStep,
      detail: `Hold the talisman over ${primaryPlanet.incense.toLowerCase()} or resting upon ${primaryPlanet.metal.toLowerCase()} until the breath settles.`,
    },
    {
      stepNumber: 5,
      title: 'Lunar Cadence & Stewardship',
      instruction: `Keep wrapped in natural cloth when not carried; refresh under ${recommendedLunarWindow.split(' (')[0].toLowerCase()}.`,
      detail: gematria.comparison.hasMerkstave
        ? `Includes active Merkstave polarity (${gematria.comparison.weightedMerkstavePct}%); periodically review whether shadow pressure still serves the brief.`
        : `Pure upright alignment (${gematria.comparison.weightedUprightPct}%) sustains steady outward expression.`,
    },
  ];

  return {
    generatedForDate: targetDate.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    runeNames,
    phoneticChant,
    intentionText,
    mediumSuggestion: `${aettInfo.medium} · Accent with ${primaryPlanet.metal.toLowerCase()}`,
    cardinalDirection: aettInfo.direction,
    primaryPlanet,
    secondaryPlanet,
    recommendedLunarWindow,
    recommendedLunarPhases,
    lunarAlignmentStatus,
    lunarAlignmentNote,
    lunarCycle,
    dayRuler,
    currentHourPlanet,
    isCurrentHourAligned,
    nextAlignedHour,
    planetaryHours: slots,
    consecrationSteps,
  };
}

export function formatRitualBriefText(
  plan: TalismanRitualPlan,
  gematria: GematriaReport
): string {
  return [
    `TALISMAN RITUAL BRIEF (${plan.generatedForDate})`,
    `Composition: ${plan.runeNames.join(' + ')}`,
    `Intention: ${plan.intentionText}`,
    `Phonetic Galdr: ${plan.phoneticChant}`,
    `Gematria Sum: ${gematria.rawSum} -> Root ${gematria.reduction.displayRoot} (${gematria.comparison.verdictLabel}, U:M ${gematria.comparison.countRatio.label})`,
    '',
    `TIMING & CORRESPONDENCES`,
    `- Primary Planetary Ruler: ${plan.primaryPlanet.planet} (${plan.primaryPlanet.dayName}) · Secondary: ${plan.secondaryPlanet.planet}`,
    `- Next Aligned Hour: ${
      plan.nextAlignedHour
        ? `${plan.nextAlignedHour.planet} (${plan.nextAlignedHour.startTimeLabel} – ${plan.nextAlignedHour.endTimeLabel})`
        : 'See planetary schedule'
    }`,
    `- Recommended Lunar Window: ${plan.recommendedLunarWindow}`,
    `- Current Moon: ${plan.lunarCycle.phaseName} (${plan.lunarCycle.illuminationPct}% lit, age ${plan.lunarCycle.ageDays}d)`,
    `- Material & Direction: ${plan.mediumSuggestion} · Face ${plan.cardinalDirection}`,
    '',
    `CONSECRATION PROTOCOL`,
    ...plan.consecrationSteps.map(
      (s) => `${s.stepNumber}. ${s.title}: ${s.instruction} ${s.detail}`
    ),
  ].join('\n');
}
