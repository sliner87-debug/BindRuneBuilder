import { ELDER_FUTHARK, RUNE_MAP, type RuneDefinition } from '../data/elderFuthark';
import { computeReductionChain, type GematriaReport } from './gematria';
import type { GeometryReport } from './geometry';
import { getBinaryLigatureAnalysis } from './ligatureMatrix';
import {
  CENTER_SPINE_X,
  MAX_RUNES,
  isRuneMerkstave,
  type PlacedRune,
} from '../types/forge';

export type SuggestionKind = 'add' | 'integrate';

export interface RuneSuggestion {
  id: string;
  kind: SuggestionKind;
  title: string;
  runeIds: string[];
  placementSummary: string;
  why: string;
  alteredMeaning: string;
  gematriaShift: string;
  applyLabel: string;
  apply: (current: PlacedRune[], makeUid: () => string) => PlacedRune[];
}

interface IntentionRule {
  pattern: RegExp;
  theme: string;
  runeIds: string[];
  meaningImpact: string;
}

const INTENTION_RULES: IntentionRule[] = [
  {
    pattern: /\b(protect|ward|shield|safe|guard|boundar|defen)/i,
    theme: 'Protection & Boundaries',
    runeIds: ['algiz', 'thurisaz', 'eihwaz', 'othala'],
    meaningImpact:
      'fortifies perimeter vigilance and seals the central axis against disruption',
  },
  {
    pattern: /\b(wealth|prosper|abund|money|success|work|career|business)/i,
    theme: 'Prosperity & Sustenance',
    runeIds: ['fehu', 'jera', 'othala', 'wunjo'],
    meaningImpact:
      'turns scattered effort into circulating abundance anchored by seasonal yield',
  },
  {
    pattern: /\b(love|ally|partner|friend|harmony|bond|peace|family|home)/i,
    theme: 'Harmony & Alliance',
    runeIds: ['gebo', 'wunjo', 'berkano', 'ehwaz'],
    meaningImpact:
      'balances individual power with reciprocal trust, warmth, and shared fellowship',
  },
  {
    pattern: /\b(clarity|focus|truth|wisdom|insight|study|speak|voice|write)/i,
    theme: 'Clarity & Insight',
    runeIds: ['ansuz', 'kenaz', 'sowilo', 'isa'],
    meaningImpact:
      'sharpens perception and transforms raw intent into clear, articulate signal',
  },
  {
    pattern: /\b(heal|renew|grow|calm|rest|health|strength|vital|stamina)/i,
    theme: 'Renewal & Vitality',
    runeIds: ['berkano', 'uruz', 'laguz', 'ingwaz'],
    meaningImpact:
      'supports physical stamina and patient regeneration without exhausting reserves',
  },
  {
    pattern: /\b(travel|journey|change|move|courage|victory|lead|goal)/i,
    theme: 'Momentum & Resolve',
    runeIds: ['raidho', 'tiwaz', 'ehwaz', 'dagaz'],
    meaningImpact:
      'aligns direction with steady cadence and principled courage across transitions',
  },
];

function computeNextGematriaShift(
  currentRunes: PlacedRune[],
  addRune: RuneDefinition
): string {
  const active = currentRunes.filter((r) => !r.hidden);
  const currentSum = active.reduce(
    (s, r) => s + (RUNE_MAP[r.runeId]?.order ?? 0),
    0
  );
  const nextSum = currentSum + addRune.order;
  const curRed = computeReductionChain(currentSum);
  const nextRed = computeReductionChain(nextSum);
  const curLabel = currentSum > 0 ? `Sum ${currentSum} (${curRed.displayRoot})` : 'Sum 0';
  return `${curLabel} -> Sum ${nextSum} (Root ${nextRed.displayRoot}${nextRed.correspondence ? `: ${nextRed.correspondence.title}` : ''})`;
}

export function generateRuneSuggestions(params: {
  runes: PlacedRune[];
  geometry: GeometryReport;
  gematria: GematriaReport;
  intention: string;
}): RuneSuggestion[] {
  const { runes, geometry, gematria, intention } = params;
  const active = runes.filter((r) => !r.hidden);
  const suggestions: RuneSuggestion[] = [];
  const canAdd = runes.length < MAX_RUNES;
  const placedIds = new Set(active.map((r) => r.runeId));
  const trimmedIntention = intention.trim();

  // Case 0: Empty canvas — suggest proven foundational starter integrations
  if (active.length === 0) {
    const starterPairs: Array<[string, string, string]> = [
      ['algiz', 'tiwaz', 'Establish a single-spine protective ward anchored by principled resolve.'],
      ['kenaz', 'ansuz', 'Pair craft illumination with clear voice for creative and study intentions.'],
      ['gebo', 'wunjo', 'Begin with reciprocal harmony and constructive fellowship along the center axis.'],
    ];

    for (const [idA, idB, reason] of starterPairs) {
      const a = RUNE_MAP[idA];
      const b = RUNE_MAP[idB];
      if (!a || !b) continue;
      const lig = getBinaryLigatureAnalysis(a, b);
      suggestions.push({
        id: `starter-${a.id}-${b.id}`,
        kind: 'add',
        title: `Begin with ${a.name} + ${b.name}`,
        runeIds: [a.id, b.id],
        placementSummary: `${lig.title} · Spine x=280`,
        why: reason,
        alteredMeaning: lig.traditionalMeaning,
        gematriaShift: `Sum ${lig.gematriaSum} -> Root ${lig.reduction.displayRoot} (${lig.reduction.correspondence?.title ?? ''})`,
        applyLabel: 'Place Pairing',
        apply: (_curr, makeUid) => [
          {
            uid: makeUid(),
            runeId: a.id,
            x: CENTER_SPINE_X,
            y: 280,
            scale: 1.7,
            rotation: 0,
            flippedX: false,
            flippedY: false,
          },
          {
            uid: makeUid(),
            runeId: b.id,
            x: CENTER_SPINE_X,
            y: 280,
            scale: 1.7,
            rotation: 0,
            flippedX: false,
            flippedY: false,
          },
        ],
      });
    }
    return suggestions;
  }

  // 1. Structural Integration suggestion if placed runes are off-spine or un-bound
  const offSpine = active.filter((r) => Math.abs(r.x - CENTER_SPINE_X) > 4);
  if (active.length >= 2 && offSpine.length > 0) {
    const names = active.map((r) => RUNE_MAP[r.runeId]?.name).filter(Boolean).join(' + ');
    suggestions.push({
      id: 'integrate-shared-spine',
      kind: 'integrate',
      title: `Fuse ${active.length} Runes onto Center Spine`,
      runeIds: active.map((r) => r.runeId),
      placementSummary: `${offSpine.length} rune${offSpine.length > 1 ? 's' : ''} off-axis -> Bind at x=280`,
      why: `Aligning ${names} onto the shared vertical axis (x=280) creates collinear shared staves instead of fragmented strokes, strengthening traditional bind-rune legibility.`,
      alteredMeaning:
        'Shifts the composition from separate adjacent symbols into a unified single-stave talisman where every rune acts simultaneously through one core pillar.',
      gematriaShift: `Preserves Sum ${gematria.rawSum} (Root ${gematria.reduction.displayRoot}) while raising spine alignment to 100%`,
      applyLabel: 'Integrate on Spine',
      apply: (curr) =>
        curr.map((r) => (r.hidden ? r : { ...r, x: CENTER_SPINE_X })),
    });
  }

  // 2. Merkstave counter-balance integration or stabilizer addition
  const merkRunes = active.filter((r) => {
    const d = RUNE_MAP[r.runeId];
    return d ? isRuneMerkstave(r.rotation, d.isRotationallySymmetrical) : false;
  });
  if (merkRunes.length > 0) {
    const firstMerk = merkRunes[0];
    const mDef = RUNE_MAP[firstMerk.runeId];
    if (mDef) {
      suggestions.push({
        id: `integrate-upright-${firstMerk.uid}`,
        kind: 'integrate',
        title: `Restore ${mDef.name} to Upright Polarity`,
        runeIds: [mDef.id],
        placementSummary: `Rotate ${mDef.name} from ${firstMerk.rotation} deg -> 0 deg`,
        why: `${mDef.name} is currently inverted in Merkstave (${firstMerk.rotation} deg), introducing shadow friction (${gematria.comparison.weightedMerkstavePct}% Merkstave weight).`,
        alteredMeaning: `Resolves ${mDef.name}'s inverted tension ("${mDef.merkstaveMeaning.split(',')[0].toLowerCase()}") back into its constructive upright current ("${mDef.uprightMeaning.split(',')[0].toLowerCase()}").`,
        gematriaShift: `Shifts Upright : Merkstave polarity cleanly back toward upright coherence`,
        applyLabel: 'Align Upright',
        apply: (curr) =>
          curr.map((r) =>
            r.uid === firstMerk.uid ? { ...r, rotation: 0 } : r
          ),
      });
    }
  }

  // 3. Intention-driven rune addition (if room remains on canvas)
  if (canAdd && trimmedIntention) {
    const matchedRule = INTENTION_RULES.find((rule) => rule.pattern.test(trimmedIntention));
    if (matchedRule) {
      const candidateId = matchedRule.runeIds.find((id) => !placedIds.has(id));
      const candidate = candidateId ? RUNE_MAP[candidateId] : null;
      if (candidate) {
        const anchor = active[0];
        const anchorDef = RUNE_MAP[anchor.runeId];
        const useSameStave = candidate.hasCentralStave && (anchorDef?.hasCentralStave ?? false);
        const targetY = useSameStave ? anchor.y : anchor.y >= 280 ? 220 : 340;
        suggestions.push({
          id: `add-intention-${candidate.id}`,
          kind: 'add',
          title: `Add ${candidate.name} for "${matchedRule.theme}"`,
          runeIds: [candidate.id],
          placementSummary: `${candidate.aett} Ætt (#${candidate.order}) · ${useSameStave ? 'Shared spine' : 'Stacked axis'}`,
          why: `Your stated intention emphasizes ${matchedRule.theme.toLowerCase()}, and ${candidate.name} (${candidate.keywords.toLowerCase()}) directly supplies that missing polarity while fitting ${useSameStave ? 'onto the same vertical stave' : 'neatly along the spine'}.`,
          alteredMeaning: `Integrating ${candidate.name} ${matchedRule.meaningImpact}, uniting ${anchorDef?.name ?? 'your base rune'} with ${candidate.uprightMeaning.split(',')[0].toLowerCase()}.`,
          gematriaShift: computeNextGematriaShift(active, candidate),
          applyLabel: `Add ${candidate.name}`,
          apply: (curr, makeUid) => [
            ...curr,
            {
              uid: makeUid(),
              runeId: candidate.id,
              x: CENTER_SPINE_X,
              y: targetY,
              scale: Number(Math.min(2, Math.max(1.1, anchor.scale)).toFixed(2)),
              rotation: 0,
              flippedX: false,
              flippedY: false,
            },
          ],
        });
      }
    }
  }

  // 4. Historical Ligature Completion / Ætt Balance Addition
  if (canAdd) {
    const anchor = active[0];
    const anchorDef = RUNE_MAP[anchor.runeId];
    if (anchorDef) {
      // Find a curated partner or cross-Ætt stabilizer not yet placed
      const preferredPartners = [
        'algiz',
        'tiwaz',
        'ansuz',
        'gebo',
        'sowilo',
        'othala',
        'jera',
        'ingwaz',
        'kenaz',
        'laguz',
        'berkano',
      ];

      // Prioritize missing Ætt if one Ætt is dominant
      const missingAettRunes = ELDER_FUTHARK.filter(
        (r) =>
          !placedIds.has(r.id) &&
          r.aett !== gematria.dominantAett &&
          preferredPartners.includes(r.id)
      );
      const pool =
        missingAettRunes.length > 0
          ? missingAettRunes
          : ELDER_FUTHARK.filter((r) => !placedIds.has(r.id) && preferredPartners.includes(r.id));

      for (const candidate of pool.slice(0, 2)) {
        const lig = getBinaryLigatureAnalysis(anchorDef, candidate);
        const targetY =
          candidate.hasCentralStave && anchorDef.hasCentralStave
            ? anchor.y
            : candidate.isRotationallySymmetrical
              ? 280
              : active.length % 2 === 1
                ? 240
                : 320;
        const scale =
          candidate.id === 'ingwaz' || candidate.id === 'othala'
            ? 1.5
            : Number(Math.min(1.9, Math.max(1.2, anchor.scale)).toFixed(2));

        suggestions.push({
          id: `add-bridge-${candidate.id}`,
          kind: 'add',
          title: lig.isHistorical
            ? `Integrate ${candidate.name} (${lig.title})`
            : `Add ${candidate.name} (${candidate.aett} Ætt)`,
          runeIds: [candidate.id],
          placementSummary: `${candidate.keywords.split('·')[0].trim()} · ${candidate.hasCentralStave ? 'Central stave' : 'Symmetrical/Enclosure'}`,
          why: lig.isHistorical
            ? `Pairs directly with ${anchorDef.name} to form the traditional "${lig.title}" (${lig.ligaturePhonetic}) bind-rune, while introducing ${candidate.aett} Ætt balance.`
            : `${candidate.name} balances ${gematria.dominantAett ? `${gematria.dominantAett} Ætt dominance` : 'your active glyphs'} and ${candidate.hasCentralStave ? 'shares the central spine cleanly' : 'frames existing strokes without crowding the core'}.`,
          alteredMeaning: `${lig.traditionalMeaning} Combined with your active composition, it shifts emphasis toward ${candidate.keywords.toLowerCase()}.`,
          gematriaShift: computeNextGematriaShift(active, candidate),
          applyLabel: `Add ${candidate.name}`,
          apply: (curr, makeUid) => [
            ...curr,
            {
              uid: makeUid(),
              runeId: candidate.id,
              x: CENTER_SPINE_X,
              y: targetY,
              scale,
              rotation: 0,
              flippedX: false,
              flippedY: false,
            },
          ],
        });
      }
    }
  }

  // 5. Symmetrical mirror / vertical cadence integration for 2+ runes
  if (active.length >= 2 && geometry.sharedStaves.length === 0) {
    const primary = active[0];
    const secondary = active[1];
    const pDef = RUNE_MAP[primary.runeId];
    const sDef = RUNE_MAP[secondary.runeId];
    if (pDef && sDef) {
      suggestions.push({
        id: 'integrate-tiered-stack',
        kind: 'integrate',
        title: `Stack ${pDef.name} & ${sDef.name} Along Spine`,
        runeIds: [pDef.id, sDef.id],
        placementSummary: `Vertical bind-axis x=280 · y=200 / y=360`,
        why: 'Separating non-stave or dense branches vertically along x=280 eliminates muddy crossings while preserving a continuous tall bind-rune silhouette.',
        alteredMeaning: `Establishes a sequential reading from ${pDef.name} (initiating impulse at crown) down into ${sDef.name} (grounded manifestation at base).`,
        gematriaShift: `Keeps Sum ${gematria.rawSum} (Root ${gematria.reduction.displayRoot}) while reducing crossing clutter`,
        applyLabel: 'Stack Vertically',
        apply: (curr) =>
          curr.map((r) => {
            if (r.uid === primary.uid) {
              return { ...r, x: CENTER_SPINE_X, y: 200, scale: 1.25 };
            }
            if (r.uid === secondary.uid) {
              return { ...r, x: CENTER_SPINE_X, y: 360, scale: 1.25 };
            }
            return r;
          }),
      });
    }
  }

  // Deduplicate by id and limit to 4 crisp suggestions
  const seen = new Set<string>();
  return suggestions
    .filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    })
    .slice(0, 4);
}
