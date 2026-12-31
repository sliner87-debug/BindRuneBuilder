import type {
  PlacedRunePayload,
  WyrdPracticeMode,
  WyrdVoiceId,
} from '../shared/providers';

const GEMINI_KEY_STORAGE = 'bindrune_gemini_api_key';

export function getGeminiApiKey(): string {
  return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() || '';
}

export function setGeminiApiKey(key: string): void {
  localStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
}

/** Wraps raw 24kHz 16-bit mono PCM bytes from Gemini TTS into a base64 WAV string */
function pcmBase64ToWavBase64(pcmBase64: string, sampleRate = 24000): string {
  const binary = window.atob(pcmBase64);
  const pcmBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    pcmBytes[i] = binary.charCodeAt(i);
  }

  const buffer = new ArrayBuffer(44 + pcmBytes.length);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.length, true);
  new Uint8Array(buffer, 44).set(pcmBytes);

  const wavBytes = new Uint8Array(buffer);
  let wavBinary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < wavBytes.length; i += chunkSize) {
    wavBinary += String.fromCharCode(...wavBytes.subarray(i, i + chunkSize));
  }
  return window.btoa(wavBinary);
}

export async function generateWyrdReadingDirect(params: {
  runes: PlacedRunePayload[];
  intention: string;
  voice: WyrdVoiceId;
  practice: WyrdPracticeMode;
  gematria: { rawSum: number; reducedRoot: string; solfeggioHz: number };
  analysisSummary?: string;
}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Missing Gemini API key. Paste your free AI Studio key first.');
  }

  const runeList = params.runes
    .map((r) => `${r.name}${r.isMerkstave ? ' (Merkstave)' : ''}`)
    .join(', ');

  // Step 1: Generate the spoken reading script via Gemini Flash
  const scriptPrompt = [
    `Write a concise, grave, atmospheric ${params.practice} spoken rune reading (under 90 words) for a bind-rune containing: ${runeList}.`,
    params.intention ? `Intention: ${params.intention}.` : '',
    `Gematria sum: ${params.gematria.rawSum} (root ${params.gematria.reducedRoot}).`,
    params.analysisSummary ? `Context: ${params.analysisSummary}` : '',
    'Output ONLY the spoken words to be read aloud. No stage directions, no markdown, no asterisks.',
  ]
    .filter(Boolean)
    .join('\n');

  const textRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: scriptPrompt }] }],
      }),
    }
  );

  const textData = await textRes.json();
  if (!textRes.ok) {
    throw new Error(textData?.error?.message || `Gemini text error (${textRes.status})`);
  }

  const script =
    textData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    `Invoke the staves: ${runeList}.`;

  // Step 2: Convert script to spoken audio via Gemini TTS
  const ttsRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: script }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voice },
            },
          },
        },
      }),
    }
  );

  const ttsData = await ttsRes.json();
  if (!ttsRes.ok) {
    throw new Error(ttsData?.error?.message || `Gemini TTS error (${ttsRes.status})`);
  }

  const rawPcmBase64 = ttsData?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!rawPcmBase64) {
    throw new Error('No audio returned from Gemini TTS.');
  }

  return {
    voice: params.voice,
    practice: params.practice,
    script,
    mimeType: 'audio/wav',
    audioBase64: pcmBase64ToWavBase64(rawPcmBase64, 24000),
  };
}
