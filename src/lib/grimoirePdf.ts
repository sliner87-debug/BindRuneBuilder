import { jsPDF } from 'jspdf';
import { RUNE_MAP } from '../data/elderFuthark';
import type { BindRuneAnalysis } from '../shared/providers';
import { renderCleanPng } from './exportCanvas';
import type { GematriaReport } from './gematria';
import { parsePathToLocalSegments, type GeometryReport } from './geometry';
import {
  isRuneMerkstave,
  normalizeAngle,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';

export interface GrimoirePdfInput {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
  gematria: GematriaReport;
  geometry: GeometryReport;
  analysis: BindRuneAnalysis | null;
}

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_LIMIT_Y = PAGE_H - 58;

// Archival parchment & iron-gall palette
const PARCHMENT: [number, number, number] = [247, 242, 230];
const INK: [number, number, number] = [24, 28, 36];
const INK_MUTED: [number, number, number] = [82, 91, 107];
const GOLD: [number, number, number] = [154, 104, 34];
const TEAL: [number, number, number] = [18, 114, 130];
const BORDER_INK: [number, number, number] = [74, 62, 46];
const CALLOUT_BG: [number, number, number] = [239, 232, 216];

/**
 * Normalizes typography characters to WinAnsi-safe equivalents so built-in
 * PDF Type1 fonts (Times / Helvetica / Courier) never render mojibake.
 */
function pdfText(raw: string): string {
  return raw
    .replace(/→/g, '->')
    .replace(/—/g, '--')
    .replace(/–/g, '-')
    .replace(/·/g, '|')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/×/g, 'x')
    .replace(/°/g, ' deg')
    .replace(/Σ/g, 'Sum')
    .replace(/−/g, '-')
    .replace(/[^\x20-\xFF]/g, '');
}

/**
 * Draws a decorative Norse braided diamond-knot medallion at (cx, cy).
 */
function drawCornerKnotwork(doc: jsPDF, cx: number, cy: number, size: number) {
  const h = size / 2;
  doc.setDrawColor(...BORDER_INK);
  doc.setLineWidth(0.9);
  doc.rect(cx - h, cy - h, size, size);

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.8);
  // Outer rotated square (diamond)
  doc.line(cx, cy - h + 2, cx + h - 2, cy);
  doc.line(cx + h - 2, cy, cx, cy + h - 2);
  doc.line(cx, cy + h - 2, cx - h + 2, cy);
  doc.line(cx - h + 2, cy, cx, cy - h + 2);

  // Inner interwoven lozenge & axis cross
  const m = h * 0.48;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.65);
  doc.line(cx - m, cy - m, cx + m, cy + m);
  doc.line(cx + m, cy - m, cx - m, cy + m);
  doc.circle(cx, cy, 2.2, 'S');
}

/**
 * Draws repeating Norse chevron / angular interlace rail along horizontal borders.
 */
function drawNorseHorizontalFret(
  doc: jsPDF,
  x1: number,
  x2: number,
  y: number,
  step: number = 14,
  amp: number = 4.2
) {
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.55);
  let x = x1;
  let up = true;
  while (x + step <= x2) {
    const nx = x + step;
    const mid = x + step / 2;
    const peakY = up ? y - amp : y + amp;
    doc.line(x, y, mid, peakY);
    doc.line(mid, peakY, nx, y);
    x = nx;
    up = !up;
  }
}

/**
 * Draws a miniature Elder Futhark rune using its exact straight-line vector path.
 */
function drawVectorRuneInPdf(
  doc: jsPDF,
  pathData: string,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  color: [number, number, number] = INK,
  lineWidth: number = 1.1
) {
  const segs = parsePathToLocalSegments(pathData);
  const scaleX = boxW / 100;
  const scaleY = boxH / 160;
  doc.setDrawColor(...color);
  doc.setLineWidth(lineWidth);
  doc.setLineCap('square');
  for (const [p1, p2] of segs) {
    doc.line(
      boxX + p1.x * scaleX,
      boxY + p1.y * scaleY,
      boxX + p2.x * scaleX,
      boxY + p2.y * scaleY
    );
  }
}

/**
 * Applies archival parchment background and decorative Norse border framing
 * onto the current PDF page.
 */
function paintGrimoirePageFrame(doc: jsPDF) {
  // Parchment base
  doc.setFillColor(...PARCHMENT);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  // Outer & inner architectural border rules
  doc.setDrawColor(...BORDER_INK);
  doc.setLineWidth(1.3);
  doc.rect(20, 20, PAGE_W - 40, PAGE_H - 40);

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.6);
  doc.rect(25, 25, PAGE_W - 50, PAGE_H - 50);

  doc.setDrawColor(...BORDER_INK);
  doc.setLineWidth(0.45);
  doc.rect(34, 34, PAGE_W - 68, PAGE_H - 68);

  // Corner knotwork medallions
  drawCornerKnotwork(doc, 27, 27, 18);
  drawCornerKnotwork(doc, PAGE_W - 27, 27, 18);
  drawCornerKnotwork(doc, 27, PAGE_H - 27, 18);
  drawCornerKnotwork(doc, PAGE_W - 27, PAGE_H - 27, 18);

  // Top & bottom chevron frets between medallions
  drawNorseHorizontalFret(doc, 46, PAGE_W - 46, 29.5, 13, 3.6);
  drawNorseHorizontalFret(doc, 46, PAGE_W - 46, PAGE_H - 29.5, 13, 3.6);

  // Subtle side tick marks along vertical rails
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  for (let y = 76; y <= PAGE_H - 76; y += 44) {
    doc.line(25, y, 34, y);
    doc.line(PAGE_W - 34, y, PAGE_W - 25, y);
  }
}

export async function generateGrimoirePdf(
  input: GrimoirePdfInput
): Promise<Blob> {
  const {
    runes,
    strokeWidth,
    strokeCap,
    frame,
    intention,
    gematria,
    geometry,
    analysis,
  } = input;

  const visibleRunes = runes.filter((r) => !r.hidden);
  const { dataUrl: glyphPngUrl } = await renderCleanPng(
    runes,
    strokeWidth,
    {
      colorway: 'transparent-ink',
      strokeCap,
      frame,
      autoCrop: true,
      cropPadding: 28,
    },
    1024
  );

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  paintGrimoirePageFrame(doc);
  let y = 60;

  const ensureSpace = (needed: number) => {
    if (y + needed > FOOTER_LIMIT_Y) {
      doc.addPage();
      paintGrimoirePageFrame(doc);
      y = 58;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...GOLD);
    doc.text(pdfText(title.toUpperCase()), MARGIN, y);
    y += 5;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 14;
  };

  const drawWrappedParagraph = (
    text: string,
    options?: {
      x?: number;
      width?: number;
      font?: 'times' | 'helvetica' | 'courier';
      style?: 'normal' | 'bold' | 'italic';
      size?: number;
      color?: [number, number, number];
      lineHeight?: number;
    }
  ) => {
    const x = options?.x ?? MARGIN;
    const width = options?.width ?? CONTENT_W;
    const font = options?.font ?? 'times';
    const style = options?.style ?? 'normal';
    const size = options?.size ?? 10.5;
    const color = options?.color ?? INK;
    const lineHeight = options?.lineHeight ?? size * 1.42;

    doc.setFont(font, style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(pdfText(text), width) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 4);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  // --- PAGE 1 HEADER BLOCK ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...GOLD);
  doc.text('ELDER FUTHARK BIND-RUNE GRIMOIRE  |  FOLIO RECORD', MARGIN, y);
  y += 20;

  const runeTitleNames = visibleRunes
    .map((r) => RUNE_MAP[r.runeId]?.name)
    .filter(Boolean)
    .join('  +  ');

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  const titleLines = doc.splitTextToSize(
    pdfText(runeTitleNames || 'Bind-Rune Composition'),
    CONTENT_W
  ) as string[];
  for (const tl of titleLines) {
    doc.text(tl, MARGIN, y);
    y += 24;
  }

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...INK_MUTED);
  const dateStamp = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(
    pdfText(
      `Forged: ${dateStamp}  |  Stroke ${strokeWidth.toFixed(1)}px (${strokeCap})  |  Frame: ${
        frame.shape === 'none' ? 'None' : `${frame.shape} (${frame.padding}px)`
      }`
    ),
    MARGIN,
    y
  );
  y += 14;

  // --- HERO BIND-RUNE PLATE + SPEC COLUMN ---
  const plateSize = 196;
  const plateX = MARGIN;
  const plateY = y;
  const specX = plateX + plateSize + 18;
  const specW = CONTENT_W - plateSize - 18;

  // Ink-framed plate box
  doc.setFillColor(253, 250, 243);
  doc.setDrawColor(...BORDER_INK);
  doc.setLineWidth(1.0);
  doc.rect(plateX, plateY, plateSize, plateSize, 'FD');
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.rect(plateX + 4, plateY + 4, plateSize - 8, plateSize - 8);

  // Subtle corner rune ticks inside artwork frame
  doc.addImage(glyphPngUrl, 'PNG', plateX + 10, plateY + 10, plateSize - 20, plateSize - 20);

  let specY = plateY + 12;
  const drawSpecRow = (label: string, val: string, accent: [number, number, number] = INK) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GOLD);
    doc.text(pdfText(label.toUpperCase()), specX, specY);
    specY += 12;
    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...accent);
    const wrapped = doc.splitTextToSize(pdfText(val), specW) as string[];
    for (const line of wrapped) {
      doc.text(line, specX, specY);
      specY += 13;
    }
    specY += 6;
  };

  drawSpecRow(
    'Intention / Brief',
    intention.trim() || 'No explicit intention brief recorded.'
  );
  drawSpecRow(
    'Runic Gematria',
    `Sum ${gematria.rawSum} -> Root ${gematria.reduction.displayRoot}${
      gematria.reduction.correspondence
        ? ` (${gematria.reduction.correspondence.title})`
        : ''
    }${
      gematria.resonanceRune
        ? ` | Resonance: ${gematria.resonanceRune.name} (#${gematria.resonanceRune.order})`
        : ''
    }`,
    TEAL
  );
  drawSpecRow(
    'Alignment vs. Merkstave',
    `${gematria.comparison.verdictLabel} | Ratio U:M ${gematria.comparison.countRatio.label} (${gematria.comparison.weightedUprightPct}% Upright / ${gematria.comparison.weightedMerkstavePct}% Merkstave)`
  );
  drawSpecRow(
    'Vector Geometry',
    `${geometry.intersections.length} crossings | ${geometry.sharedStaves.length} shared staves | ${geometry.closedRegionCount} closed loops`
  );

  y = Math.max(plateY + plateSize, specY) + 14;

  // --- PLACED RUNES & PERSONAL LORE NOTES ---
  drawSectionHeading('Placed Runes, Orientations & Personal Lore');

  for (let idx = 0; idx < visibleRunes.length; idx++) {
    const placed = visibleRunes[idx];
    const def = RUNE_MAP[placed.runeId];
    if (!def) continue;

    const merk = isRuneMerkstave(placed.rotation, def.isRotationallySymmetrical);
    const normRot = Math.round(normalizeAngle(placed.rotation));
    const hasNotes = Boolean(
      placed.notes?.attunement?.trim() ||
        placed.notes?.deity?.trim() ||
        placed.notes?.historicalRef?.trim()
    );

    ensureSpace(hasNotes ? 74 : 42);

    const cardTop = y - 6;
    const glyphBoxW = 20;
    const glyphBoxH = 30;
    doc.setFillColor(...CALLOUT_BG);
    doc.setDrawColor(...BORDER_INK);
    doc.setLineWidth(0.5);
    doc.rect(MARGIN, cardTop, 28, 36, 'FD');
    drawVectorRuneInPdf(doc, def.pathData, MARGIN + 4, cardTop + 3, glyphBoxW, glyphBoxH);

    const textX = MARGIN + 38;
    const textW = CONTENT_W - 38;
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(
      pdfText(
        `${idx + 1}. ${def.name} ("${def.phonetic}")  |  ${def.aett} Aett`
      ),
      textX,
      y + 4
    );

    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...(merk ? GOLD : INK_MUTED));
    doc.text(
      pdfText(
        `${merk ? 'MERKSTAVE' : 'Upright'}  |  Rot ${normRot} deg  |  Scale ${placed.scale.toFixed(
          2
        )}x${placed.flippedX ? '  |  Mirror X' : ''}${placed.flippedY ? '  |  Mirror Y' : ''}`
      ),
      textX,
      y + 17
    );

    y += 32;

    if (hasNotes && placed.notes) {
      if (placed.notes.attunement?.trim()) {
        drawWrappedParagraph(`Attunement: ${placed.notes.attunement.trim()}`, {
          x: textX,
          width: textW,
          size: 9.5,
          color: INK,
        });
      }
      if (placed.notes.deity?.trim()) {
        drawWrappedParagraph(`Deity / Mythic Association: ${placed.notes.deity.trim()}`, {
          x: textX,
          width: textW,
          size: 9.5,
          color: INK_MUTED,
        });
      }
      if (placed.notes.historicalRef?.trim()) {
        drawWrappedParagraph(
          `Historical Reference: ${placed.notes.historicalRef.trim()}`,
          {
            x: textX,
            width: textW,
            size: 9.5,
            style: 'italic',
            color: INK_MUTED,
          }
        );
      }
    } else {
      drawWrappedParagraph(`Traditional Essence: ${def.uprightMeaning}`, {
        x: textX,
        width: textW,
        size: 9.2,
        color: INK_MUTED,
      });
    }
    y += 6;
  }

  // --- AI ANALYSIS REPORT ---
  drawSectionHeading('AI Symbolic & Geometric Analysis');

  if (!analysis) {
    drawWrappedParagraph(
      'No AI vision analysis has been generated for this composition yet. Run "Analyze Bind-Rune" in the Forge workspace before exporting to embed the complete AI synthesis, phantom-rune inspection, and symbolic interpretations onto this grimoire folio.',
      { style: 'italic', color: INK_MUTED }
    );
  } else {
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...TEAL);
    doc.text(
      pdfText(
        `Architecture: ${analysis.architecture}  |  Model: ${analysis.model}  |  Analyzed: ${new Date(
          analysis.analyzedAt
        ).toLocaleString()}`
      ),
      MARGIN,
      y
    );
    y += 15;

    drawWrappedParagraph(analysis.summary, { size: 10.5, color: INK });
    y += 6;

    if (analysis.intentionAlignment) {
      drawWrappedParagraph(`Intention Alignment: ${analysis.intentionAlignment}`, {
        size: 10,
        style: 'italic',
        color: INK_MUTED,
      });
      y += 6;
    }

    if (analysis.constituentBreakdown.length > 0) {
      drawSectionHeading('Constituent Breakdown');
      for (const item of analysis.constituentBreakdown) {
        ensureSpace(28);
        drawWrappedParagraph(
          `${item.name} [${item.orientation}]: ${item.role}`,
          { size: 9.8 }
        );
        y += 3;
      }
    }

    drawSectionHeading('Phantom Runes Detected');
    if (analysis.phantomRunes.length === 0) {
      drawWrappedParagraph(
        'No unintended emergent runes detected in stroke intersections or negative space.',
        { size: 9.8, color: TEAL }
      );
    } else {
      for (const phantom of analysis.phantomRunes) {
        drawWrappedParagraph(`${phantom.name}: ${phantom.note}`, {
          size: 9.8,
          color: GOLD,
        });
        y += 3;
      }
    }

    if (analysis.interpretations.length > 0) {
      drawSectionHeading('Symbolic Interpretations');
      analysis.interpretations.forEach((interp, idx) => {
        ensureSpace(32);
        drawWrappedParagraph(`0${idx + 1}. ${interp.title}`, {
          style: 'bold',
          size: 10.5,
          color: INK,
        });
        drawWrappedParagraph(interp.description, {
          x: MARGIN + 14,
          width: CONTENT_W - 14,
          size: 9.8,
          color: INK_MUTED,
        });
        y += 4;
      });
    }

    if (analysis.geometricNotes.length > 0) {
      drawSectionHeading('Geometric Refinement Notes');
      for (const note of analysis.geometricNotes) {
        drawWrappedParagraph(`- ${note}`, { size: 9.8 });
        y += 2;
      }
    }
  }

  // Stamp page numbers on all pages inside bottom frame rail
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_MUTED);
    doc.text(
      `Bind-Rune Forge Grimoire  |  Page ${p} of ${pageCount}`,
      PAGE_W / 2,
      PAGE_H - 42,
      { align: 'center' }
    );
  }

  return doc.output('blob');
}
