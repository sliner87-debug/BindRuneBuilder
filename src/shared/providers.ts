export type ProviderId = 'gemini' | 'huggingface' | 'openrouter';

export interface ModelOption {
  id: string;
  label: string;
  note: string;
}

export interface ProviderDefinition {
  id: ProviderId;
  label: string;
  envHint: string;
  models: ModelOption[];
}

export const PROVIDER_CATALOG: ProviderDefinition[] = [
  {
    id: 'gemini',
    label: 'Gemini',
    envHint: 'GEMINI_API_KEY',
    models: [
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash-Lite (Free)',
        note: 'Fast & reliable geometric analysis',
      },
      {
        id: 'gemini-helium',
        label: 'Gemini Helium (Free)',
        note: 'Deeper symbolic reasoning pass',
      },
      {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen',
        note: 'Alternate reasoning model',
      },
    ],
  },
  {
    id: 'huggingface',
    label: 'HuggingFace',
    envHint: 'HF_TOKEN',
    models: [
      {
        id: 'Qwen/Qwen2.5-VL-72B-Instruct',
        label: 'Qwen 2.5 VL 72B Instruct',
        note: 'High-precision open vision model',
      },
      {
        id: 'meta-llama/Llama-3.2-90B-Vision-Instruct',
        label: 'Llama 3.2 90B Vision',
        note: 'Detailed multimodal reasoning',
      },
      {
        id: 'meta-llama/Llama-3.2-11B-Vision-Instruct',
        label: 'Llama 3.2 11B Vision',
        note: 'Compact fast vision pass',
      },
    ],
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    envHint: 'OPENROUTER_API_KEY',
    models: [
      {
        id: 'google/gemini-2.5-flash',
        label: 'Gemini 2.5 Flash (OR)',
        note: 'Fast multimodal routing',
      },
      {
        id: 'openai/gpt-4o-mini',
        label: 'GPT-4o mini',
        note: 'Low-latency structured vision',
      },
      {
        id: 'anthropic/claude-3.5-sonnet',
        label: 'Claude 3.5 Sonnet',
        note: 'Nuanced symbolic synthesis',
      },
      {
        id: 'qwen/qwen-2.5-vl-72b-instruct',
        label: 'Qwen 2.5 VL 72B (OR)',
        note: 'Open-weights vision routing',
      },
    ],
  },
];

export const ALLOWED_MODELS: Record<ProviderId, string[]> = {
  gemini: PROVIDER_CATALOG[0].models.map((m) => m.id),
  huggingface: PROVIDER_CATALOG[1].models.map((m) => m.id),
  openrouter: PROVIDER_CATALOG[2].models.map((m) => m.id),
};

export interface ProviderStatusMap {
  gemini: boolean;
  huggingface: boolean;
  openrouter: boolean;
}

export interface PlacedRunePayload {
  uid: string;
  id: string;
  name: string;
  aett: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flippedX: boolean;
  flippedY: boolean;
  isMerkstave: boolean;
}

export interface GeometrySummaryPayload {
  intersectionCount: number;
  sharedStaveCount: number;
  closedRegionCount: number;
  outOfBoundsNames: string[];
  crossings: Array<{
    x: number;
    y: number;
    runes: string[];
  }>;
  sharedStaves: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    runes: string[];
  }>;
}

export interface ConstituentItem {
  name: string;
  orientation: string;
  role: string;
}

export interface PhantomRuneItem {
  name: string;
  note: string;
}

export interface InterpretationItem {
  title: string;
  description: string;
}

export interface RefinementPatch {
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
}

export interface SuggestedRefinement {
  targetUid: string;
  runeName: string;
  actionLabel: string;
  rationale: string;
  patch: RefinementPatch;
}

export interface BindRuneAnalysis {
  summary: string;
  architecture: string;
  intentionAlignment: string;
  constituentBreakdown: ConstituentItem[];
  phantomRunes: PhantomRuneItem[];
  interpretations: InterpretationItem[];
  geometricNotes: string[];
  suggestedRefinements: SuggestedRefinement[];
  provider: ProviderId;
  model: string;
  analyzedAt: string;
}

export interface RuneSuggestionResponse {
  kind: 'add' | 'integrate';
  title: string;
  runeId: string;
  targetUid?: string;
  placement: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
  };
  why: string;
  alteredMeaning: string;
  model: string;
}

export type AssistantModelId = 'gemini-helium' | 'gemini-3.5-flash-lite';
export type AssistantMode = 'build' | 'research' | 'critique';

export const ASSISTANT_MODELS: Array<{
  id: AssistantModelId;
  label: string;
  note: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Free)',
    note: 'Fast & reliable conversational counsel',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium (Free)',
    note: 'Deeper epigraphic reasoning & synthesis',
  },
];

export interface AssistantBlueprintRune {
  runeId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flippedX: boolean;
  flippedY: boolean;
  role?: string;
}

export interface AssistantBlueprint {
  title: string;
  summary: string;
  intention: string;
  strokeWidth: number;
  strokeCap: 'square' | 'round' | 'butt';
  frame: {
    shape: 'none' | 'circle' | 'diamond' | 'octagon';
    padding: number;
  };
  runes: AssistantBlueprintRune[];
  historicalBasis?: string;
}

export interface AssistantCitation {
  title: string;
  url: string;
}

export interface AssistantChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantCanvasContextPayload {
  runes: PlacedRunePayload[];
  strokeWidth: number;
  strokeCap: 'square' | 'round' | 'butt';
  frame: {
    shape: 'none' | 'circle' | 'diamond' | 'octagon';
    padding: number;
  };
  intention: string;
  geometry: GeometrySummaryPayload | null;
  gematriaSummary?: {
    system: string;
    rawSum: number;
    reducedRoot: string;
    solfeggioHz: number;
    uprightCount: number;
    merkstaveCount: number;
    alignmentRatioLabel: string;
  };
}

export interface AssistantChatResponse {
  reply: string;
  mode: AssistantMode;
  model: AssistantModelId;
  citations: AssistantCitation[];
  proposedBuild?: AssistantBlueprint;
  suggestedAdjustments?: SuggestedRefinement[];
  referencedRuneIds?: string[];
  followUpPrompts?: string[];
  answeredAt: string;
}

export type WyrdVoiceId = 'Charon' | 'Fenrir' | 'Kore';

export type WyrdPracticeMode = 'galdr' | 'seidr' | 'geidr' | 'consecration';

export const WYRD_PRACTICES: Array<{
  id: WyrdPracticeMode;
  label: string;
  subtitle: string;
  summary: string;
}> = [
  {
    id: 'galdr',
    label: 'Galdr',
    subtitle: 'Chanted Vocal Intonation',
    summary:
      'Metrical rune-singing (*galdrar*, from *gala* "to chant") using sustained breath, vowel resonance, and clear consonant articulation.',
  },
  {
    id: 'seidr',
    label: 'Seiðr',
    subtitle: 'Trance-Weaving Cadence',
    summary:
      'Prophetic *Völva* & *varðlokkur* thread-weaving: low humming undercurrents, measured breath intervals, and liminal wyrd-focus.',
  },
  {
    id: 'geidr',
    label: 'Geiðr',
    subtitle: 'Ecstatic Breath & Threshold',
    summary:
      'Breath-driven threshold voicing: spinal breath cadence, guttural/aspirated pulses, and ecstatic resonance to stir and seal the staves.',
  },
  {
    id: 'consecration',
    label: 'Consecration',
    subtitle: 'Carving & Naming',
    summary:
      'Ceremonial naming over carved stone, wood, or ink as each stave and outer boundary ring is drawn and anchored.',
  },
];

export interface WyrdVocalRuneGuide {
  name: string;
  protoName: string;
  ipa: string;
  howToSay: string;
  vocalTip: string;
}

export interface WyrdVocalGuide {
  phoneticChant: string;
  ipaSummary: string;
  overallCadence: string;
  runePronunciations: WyrdVocalRuneGuide[];
  practiceApplication: {
    traditionTitle: string;
    postureAndBreath: string;
    vocalTechnique: string;
    ritualStep: string;
    historicalNote: string;
  };
}

export const WYRD_VOICES: Array<{
  id: WyrdVoiceId;
  label: string;
  role: string;
  note: string;
}> = [
  {
    id: 'Charon',
    label: 'Charon · Elder Seer',
    role: 'Elder Seer',
    note: 'Deep, grave & measured Wyrd-Weaver',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir · Rune-Skald',
    role: 'Rune-Skald',
    note: 'Commanding, resonant skaldic cadence',
  },
  {
    id: 'Kore',
    label: 'Kore · Völva Weaver',
    role: 'Völva Weaver',
    note: 'Poised, prophetic seeress reading',
  },
];

export interface WyrdReadingResponse {
  script: string;
  audioBase64: string;
  mimeType: string;
  voice: WyrdVoiceId;
  practice: WyrdPracticeMode;
  vocalGuide: WyrdVocalGuide;
  textModel: string;
  ttsModel: string;
  generatedAt: string;
}


