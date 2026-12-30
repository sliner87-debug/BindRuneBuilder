import { RUNE_MAP } from '../data/elderFuthark';
import {
  buildTransformString,
  CANVAS_SIZE,
  type ExportColorway,
  type ExportPrintPresetId,
  type ExportResolution,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import { analyzeGeometry, type BoundingBox } from './geometry';

export interface ExportOptions {
  colorway: ExportColorway;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  autoCrop: boolean;
  cropPadding: number;
  printPreset?: ExportPrintPresetId;
  showPrintGuides?: boolean;
}

export interface PrintPresetConfig {
  id: ExportPrintPresetId;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  pixelSummary: string;
  mmWidth: number | null;
  mmHeight: number | null;
  pngWidth: number;
  pngHeight: number;
  guideShape: 'none' | 'circle' | 'rect';
  note: string;
}

export const PRINT_PRESET_LIST: PrintPresetConfig[] = [
  {
    id: 'custom-square',
    label: 'Custom Square (Digital)',
    shortLabel: 'Square',
    dimensionsLabel: '1:1 Aspect',
    pixelSummary: '1024–4096 px',
    mmWidth: null,
    mmHeight: null,
    pngWidth: 1024,
    pngHeight: 1024,
    guideShape: 'none',
    note: 'Standard square export using selected pixel resolution.',
  },
  {
    id: 'a4-parchment',
    label: 'A4 Parchment',
    shortLabel: 'A4',
    dimensionsLabel: '210 × 297 mm',
    pixelSummary: '2480 × 3508 px · 300 DPI',
    mmWidth: 210,
    mmHeight: 297,
    pngWidth: 2480,
    pngHeight: 3508,
    guideShape: 'rect',
    note: 'International folio sheet for altar prints & framed parchment.',
  },
  {
    id: 'letter-folio',
    label: 'US Letter Folio',
    shortLabel: 'Letter',
    dimensionsLabel: '8.5 × 11 in',
    pixelSummary: '2550 × 3300 px · 300 DPI',
    mmWidth: 215.9,
    mmHeight: 279.4,
    pngWidth: 2550,
    pngHeight: 3300,
    guideShape: 'rect',
    note: 'North American full-page grimoire & stencil print sheet.',
  },
  {
    id: 'a5-grimoire',
    label: 'A5 Grimoire Page',
    shortLabel: 'A5',
    dimensionsLabel: '148 × 210 mm',
    pixelSummary: '1748 × 2480 px · 300 DPI',
    mmWidth: 148,
    mmHeight: 210,
    pngWidth: 1748,
    pngHeight: 2480,
    guideShape: 'rect',
    note: 'Compact half-sheet journal & ritual booklet insert.',
  },
  {
    id: 'amulet-token',
    label: 'Amulet Token Circle',
    shortLabel: 'Token Ø40',
    dimensionsLabel: '40 mm Ø Disc',
    pixelSummary: '1200 × 1200 px · 40mm SVG',
    mmWidth: 40,
    mmHeight: 40,
    pngWidth: 1200,
    pngHeight: 1200,
    guideShape: 'circle',
    note: 'Circular pocket coin, wood-burned disc, or laser-etched medallion.',
  },
  {
    id: 'pendant-scale',
    label: 'Pendant Scale',
    shortLabel: 'Pendant',
    dimensionsLabel: '25 × 38 mm',
    pixelSummary: '1000 × 1520 px · 25×38mm SVG',
    mmWidth: 25,
    mmHeight: 38,
    pngWidth: 1000,
    pngHeight: 1520,
    guideShape: 'rect',
    note: 'Exact jewelry tag scale for metal etching or silver casting.',
  },
  {
    id: 'stave-bookmark',
    label: 'Wood Stave Strip',
    shortLabel: 'Stave 50×150',
    dimensionsLabel: '50 × 150 mm',
    pixelSummary: '900 × 2700 px · 50×150mm SVG',
    mmWidth: 50,
    mmHeight: 150,
    pngWidth: 900,
    pngHeight: 2700,
    guideShape: 'rect',
    note: 'Tall vertical strip suited for carved cedar staves & bookmarks.',
  },
];

export const PRINT_PRESET_CONFIG: Record<ExportPrintPresetId, PrintPresetConfig> =
  Object.fromEntries(
    PRINT_PRESET_LIST.map((preset) => [preset.id, preset])
  ) as Record<ExportPrintPresetId, PrintPresetConfig>;

export function getExportPixelDimensions(
  options: ExportOptions,
  outputSize: ExportResolution | 768 | 512 = 1024
): { width: number; height: number; preset: PrintPresetConfig } {
  const presetId: ExportPrintPresetId = options.printPreset ?? 'custom-square';
  const preset = PRINT_PRESET_CONFIG[presetId] ?? PRINT_PRESET_CONFIG['custom-square'];
  if (preset.id === 'custom-square') {
    return { width: outputSize, height: outputSize, preset };
  }
  return { width: preset.pngWidth, height: preset.pngHeight, preset };
}

export const COLORWAY_CONFIG: Record<
  ExportColorway,
  { label: string; bg: string | null; stroke: string; shortNote: string }
> = {
  obsidian: {
    label: 'Bone on Obsidian',
    bg: '#0b0e14',
    stroke: '#f1f5f9',
    shortNote: '#0b0e14',
  },
  'transparent-bone': {
    label: 'Transparent Bone',
    bg: null,
    stroke: '#f1f5f9',
    shortNote: 'alpha',
  },
  'stencil-white': {
    label: 'Stencil Black on White',
    bg: '#ffffff',
    stroke: '#0f172a',
    shortNote: '#ffffff',
  },
  'transparent-ink': {
    label: 'Transparent Ink',
    bg: null,
    stroke: '#0f172a',
    shortNote: 'alpha',
  },
};

/**
 * Generates exact SVG markup for Circle, Diamond, or Octagon enclosing frames
 * centered around the bind-rune glyph bounding box.
 */
export function buildFrameSvgElement(
  glyphBox: BoundingBox | null,
  frame: FrameConfig,
  strokeColor: string,
  strokeWidth: number
): string {
  if (!glyphBox || frame.shape === 'none') return '';

  const cx = (glyphBox.minX + glyphBox.maxX) / 2;
  const cy = (glyphBox.minY + glyphBox.maxY) / 2;
  const halfW = glyphBox.width / 2;
  const halfH = glyphBox.height / 2;
  const pad = frame.padding;
  const frameStroke = Number(Math.max(1.5, strokeWidth * 0.72).toFixed(2));

  if (frame.shape === 'circle') {
    const r = Number((Math.hypot(halfW, halfH) + pad).toFixed(2));
    return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="${frameStroke}" />`;
  }

  if (frame.shape === 'diamond') {
    const r = Number((halfW + halfH + pad * 1.25).toFixed(2));
    const pts = [
      `${cx.toFixed(2)},${(cy - r).toFixed(2)}`,
      `${(cx + r).toFixed(2)},${cy.toFixed(2)}`,
      `${cx.toFixed(2)},${(cy + r).toFixed(2)}`,
      `${(cx - r).toFixed(2)},${cy.toFixed(2)}`,
    ].join(' ');
    return `<polygon points="${pts}" fill="none" stroke="${strokeColor}" stroke-width="${frameStroke}" stroke-linejoin="miter" />`;
  }

  // Octagon
  const r = Number(
    (Math.max(halfW, halfH, (halfW + halfH) / Math.SQRT2) + pad * 1.15).toFixed(2)
  );
  const pts = Array.from({ length: 8 }, (_, idx) => {
    const angle = ((idx * 45 + 22.5) * Math.PI) / 180;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    return `${px.toFixed(2)},${py.toFixed(2)}`;
  }).join(' ');
  return `<polygon points="${pts}" fill="none" stroke="${strokeColor}" stroke-width="${frameStroke}" stroke-linejoin="miter" />`;
}

export function computeExportViewBox(
  runes: PlacedRune[],
  strokeWidth: number,
  options: ExportOptions
): { x: number; y: number; width: number; height: number } {
  const presetId: ExportPrintPresetId = options.printPreset ?? 'custom-square';
  const preset = PRINT_PRESET_CONFIG[presetId] ?? PRINT_PRESET_CONFIG['custom-square'];
  const targetRatio = preset.pngWidth / preset.pngHeight;

  let baseX = 0;
  let baseY = 0;
  let baseW = CANVAS_SIZE;
  let baseH = CANVAS_SIZE;

  if (options.autoCrop || preset.id !== 'custom-square') {
    const report = analyzeGeometry(runes, options.frame);
    if (report.overallBox && options.autoCrop) {
      const margin = Math.max(8, options.cropPadding) + strokeWidth;
      baseX = report.overallBox.minX - margin;
      baseY = report.overallBox.minY - margin;
      baseW = Math.max(80, report.overallBox.width + margin * 2);
      baseH = Math.max(80, report.overallBox.height + margin * 2);
    } else if (preset.id !== 'custom-square') {
      // Give generous balanced margin around artwork when printing full talisman page
      const extraPad = preset.guideShape === 'circle' ? 56 : 44;
      baseX = -extraPad;
      baseY = -extraPad;
      baseW = CANVAS_SIZE + extraPad * 2;
      baseH = CANVAS_SIZE + extraPad * 2;
    }
  }

  // For circular tokens, ensure the diagonal fits comfortably inside the inscribed cut circle
  if (preset.guideShape === 'circle') {
    const diag = Math.hypot(baseW, baseH);
    const needed = Math.max(baseW, baseH, diag * 0.88);
    const cx = baseX + baseW / 2;
    const cy = baseY + baseH / 2;
    baseW = needed;
    baseH = needed;
    baseX = cx - needed / 2;
    baseY = cy - needed / 2;
  }

  // Fit inside target preset aspect ratio without clipping or stretching
  const cx = baseX + baseW / 2;
  const cy = baseY + baseH / 2;
  let finalW = baseW;
  let finalH = baseH;

  if (finalW / finalH < targetRatio) {
    finalW = finalH * targetRatio;
  } else {
    finalH = finalW / targetRatio;
  }

  return {
    x: Number((cx - finalW / 2).toFixed(2)),
    y: Number((cy - finalH / 2).toFixed(2)),
    width: Number(finalW.toFixed(2)),
    height: Number(finalH.toFixed(2)),
  };
}

function buildPrintGuideSvg(
  viewBox: { x: number; y: number; width: number; height: number },
  preset: PrintPresetConfig,
  colorway: ExportColorway
): string {
  if (preset.guideShape === 'none') return '';
  const guideStroke =
    colorway === 'stencil-white' || colorway === 'transparent-ink'
      ? '#64748b'
      : '#38bdf8';

  if (preset.guideShape === 'circle') {
    const cx = viewBox.x + viewBox.width / 2;
    const cy = viewBox.y + viewBox.height / 2;
    const r = Math.min(viewBox.width, viewBox.height) * 0.455;
    return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="${guideStroke}" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="6 5" />`;
  }

  const insetX = viewBox.width * 0.05;
  const insetY = viewBox.height * 0.05;
  const rx = viewBox.x + insetX;
  const ry = viewBox.y + insetY;
  const rw = viewBox.width - insetX * 2;
  const rh = viewBox.height - insetY * 2;
  return `<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" fill="none" stroke="${guideStroke}" stroke-opacity="0.35" stroke-width="1.3" stroke-dasharray="7 5" />`;
}

/**
 * Generates a clean, standalone SVG string containing visible placed rune paths
 * and optional enclosing frame. Bakes scaled stroke weights directly (strokeWidth / scale).
 */
export function buildCleanSvgString(
  runes: PlacedRune[],
  strokeWidth: number,
  options: ExportOptions
): string {
  const palette = COLORWAY_CONFIG[options.colorway];
  const strokeJoin = options.strokeCap === 'round' ? 'round' : 'miter';
  const viewBox = computeExportViewBox(runes, strokeWidth, options);
  const presetId: ExportPrintPresetId = options.printPreset ?? 'custom-square';
  const preset = PRINT_PRESET_CONFIG[presetId] ?? PRINT_PRESET_CONFIG['custom-square'];

  // Compute glyph box (without frame) to size frame ring
  const glyphOnlyReport = analyzeGeometry(runes, { shape: 'none', padding: 0 });
  const frameEl = buildFrameSvgElement(
    glyphOnlyReport.overallBox,
    options.frame,
    palette.stroke,
    strokeWidth
  );

  const bgRect = palette.bg
    ? `<rect x="${viewBox.x}" y="${viewBox.y}" width="${viewBox.width}" height="${viewBox.height}" fill="${palette.bg}" />`
    : '';

  const printGuideEl = options.showPrintGuides
    ? buildPrintGuideSvg(viewBox, preset, options.colorway)
    : '';

  const paths = runes
    .filter((placed) => !placed.hidden)
    .map((placed) => {
      const def = RUNE_MAP[placed.runeId];
      if (!def) return '';
      const bakedStrokeWidth = Number(
        (strokeWidth / Math.max(0.01, placed.scale)).toFixed(3)
      );
      return `<g transform="${buildTransformString(placed)}"><path d="${def.pathData}" fill="none" stroke="${palette.stroke}" stroke-width="${bakedStrokeWidth}" stroke-linecap="${options.strokeCap}" stroke-linejoin="${strokeJoin}" /></g>`;
    })
    .filter(Boolean)
    .join('\n  ');

  const widthAttr = preset.mmWidth ? `${preset.mmWidth}mm` : `${viewBox.width}`;
  const heightAttr = preset.mmHeight ? `${preset.mmHeight}mm` : `${viewBox.height}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}" width="${widthAttr}" height="${heightAttr}">
  ${bgRect}
  ${printGuideEl}
  ${frameEl}
  ${paths}
</svg>`;
}

/**
 * Renders the clean SVG onto an offscreen HTML5 Canvas at the requested resolution
 * (or active print preset dimensions) and returns a PNG data URL plus raw base64 string.
 */
export async function renderCleanPng(
  runes: PlacedRune[],
  strokeWidth: number,
  options: ExportOptions,
  outputSize: ExportResolution | 768 | 512 = 1024
): Promise<{ dataUrl: string; base64: string; width: number; height: number }> {
  const palette = COLORWAY_CONFIG[options.colorway];
  const { width: targetWidth, height: targetHeight } = getExportPixelDimensions(
    options,
    outputSize
  );
  const svg = buildCleanSvgString(runes, strokeWidth, options);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG snapshot.'));
      image.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize offscreen canvas context.');
    }

    if (palette.bg) {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    } else {
      ctx.clearRect(0, 0, targetWidth, targetHeight);
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    return { dataUrl, base64, width: targetWidth, height: targetHeight };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvgFile(
  runes: PlacedRune[],
  strokeWidth: number,
  options: ExportOptions,
  filename: string = 'bind-rune.svg'
): void {
  const svg = buildCleanSvgString(runes, strokeWidth, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerFileDownload(blob, filename);
}

export async function downloadPngFile(
  runes: PlacedRune[],
  strokeWidth: number,
  options: ExportOptions,
  resolution: ExportResolution = 1024,
  filename: string = 'bind-rune.png'
): Promise<{ width: number; height: number }> {
  const { dataUrl, width, height } = await renderCleanPng(
    runes,
    strokeWidth,
    options,
    resolution
  );
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  triggerFileDownload(blob, filename);
  return { width, height };
}
