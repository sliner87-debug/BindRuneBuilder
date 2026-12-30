import type { RuneDefinition } from '../data/elderFuthark';

interface RuneGlyphProps {
  rune: RuneDefinition;
  className?: string;
  strokeWidth?: number;
  strokeColor?: string;
}

export function RuneGlyph({
  rune,
  className = 'w-8 h-12',
  strokeWidth = 6,
  strokeColor = 'currentColor',
}: RuneGlyphProps) {
  return (
    <svg
      viewBox="0 0 100 160"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path
        d={rune.pathData}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
