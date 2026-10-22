// Layout information lets the parser tell a prominent amount (the big number
// at the top of a UPI screen) apart from transaction ids, phone numbers and
// other numbers that are scattered around the page.
//
// The coordinate system is normalised so that `y` always grows downwards and
// `x` always grows to the right, no matter whether the source was an image
// scan (OCR) or a PDF page.

export type LayoutWord = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LayoutLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  words: LayoutWord[];
};

export type ReceiptLayout = {
  lines: LayoutLine[];
  width: number;
  height: number;
};

export function emptyLayout(): ReceiptLayout {
  return { lines: [], width: 0, height: 0 };
}

function lineFromWords(words: LayoutWord[]): LayoutLine {
  const x = Math.min(...words.map((word) => word.x));
  const y = Math.min(...words.map((word) => word.y));
  const right = Math.max(...words.map((word) => word.x + word.width));
  const bottom = Math.max(...words.map((word) => word.y + word.height));

  return {
    text: words.map((word) => word.text).join(" ").replace(/\s+/g, " ").trim(),
    x,
    y,
    width: right - x,
    height: bottom - y,
    words,
  };
}

export function buildLayoutFromWords(words: LayoutWord[]): ReceiptLayout {
  const usable = words.filter((word) => word.text.trim().length > 0);
  if (usable.length === 0) return emptyLayout();

  const sorted = [...usable].sort((a, b) => a.y - b.y || a.x - b.x);
  const groups: LayoutWord[][] = [];

  for (const word of sorted) {
    const group = groups[groups.length - 1];
    const previous = group?.[group.length - 1];
    if (
      previous &&
      Math.abs(word.y - previous.y) <= Math.max(4, previous.height * 0.6)
    ) {
      group.push(word);
      continue;
    }
    groups.push([word]);
  }

  const lines = groups.map((group) =>
    lineFromWords([...group].sort((a, b) => a.x - b.x)),
  );

  const width = Math.max(...lines.map((line) => line.x + line.width));
  const height = Math.max(...lines.map((line) => line.y + line.height));

  return { lines, width, height };
}

type OcrWordLike = {
  text?: string;
  bbox?: { x0: number; y0: number; x1: number; y1: number };
};

type OcrLineLike = {
  text?: string;
  bbox?: { x0: number; y0: number; x1: number; y1: number };
  words?: OcrWordLike[];
};

type OcrBlockLike = {
  paragraphs?: { lines?: OcrLineLike[] }[];
};

// Tesseract hands back a tree of blocks -> paragraphs -> lines -> words.
export function layoutFromOcrBlocks(
  blocks: OcrBlockLike[] | null | undefined,
): ReceiptLayout | null {
  if (!blocks || blocks.length === 0) return null;

  const lines: LayoutLine[] = [];

  for (const block of blocks) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        const words: LayoutWord[] = (line.words ?? [])
          .map((word) => ({
            text: (word.text ?? "").trim(),
            x: word.bbox?.x0 ?? 0,
            y: word.bbox?.y0 ?? 0,
            width: (word.bbox?.x1 ?? 0) - (word.bbox?.x0 ?? 0),
            height: (word.bbox?.y1 ?? 0) - (word.bbox?.y0 ?? 0),
          }))
          .filter((word) => word.text.length > 0);

        if (words.length === 0) continue;

        const built = lineFromWords(words);
        built.text = (line.text ?? built.text).replace(/\s+/g, " ").trim();
        lines.push(built);
      }
    }
  }

  if (lines.length === 0) return null;

  lines.sort((a, b) => a.y - b.y || a.x - b.x);
  const width = Math.max(...lines.map((line) => line.x + line.width));
  const height = Math.max(...lines.map((line) => line.y + line.height));

  return { lines, width, height };
}

export type PdfTextItemLike = {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
};

// PDF text items carry their position in the page matrix. The y axis points
// upwards in PDF, so it is flipped here to keep the layout consistent.
export function layoutFromPdfItems(
  items: PdfTextItemLike[],
  pageHeight: number,
): ReceiptLayout | null {
  const words: LayoutWord[] = [];
  const eolBreaks = new Set<number>();

  items.forEach((item, index) => {
    const text = (item.str ?? "").trim();
    if (text.length === 0) return;

    const scale = Math.hypot(item.transform?.[0] ?? 0, item.transform?.[1] ?? 0);
    const height = Math.abs(item.transform?.[3] ?? 0) || item.height || scale || 10;
    const x = item.transform?.[4] ?? 0;
    const top = pageHeight - (item.transform?.[5] ?? 0) - height;

    words.push({
      text,
      x,
      y: top,
      width: item.width || text.length * height * 0.5,
      height,
    });

    if (item.hasEOL) eolBreaks.add(index);
  });

  if (words.length === 0) return null;

  // Items that end a line must not be merged with the following item.
  const forcedBreak = new Set<string>();
  items.forEach((item, index) => {
    if (item.hasEOL && words[index]) forcedBreak.add(`${words[index].x}:${words[index].y}`);
  });

  const layout = buildLayoutFromWords(words);
  const lines = layout.lines.filter((line) => !forcedBreak.has(`${line.x}:${line.y}`));

  return {
    lines: lines.length > 0 ? lines : layout.lines,
    width: layout.width,
    height: layout.height || pageHeight,
  };
}

// The typical text height of the page. Anything noticeably taller is a
// headline amount.
export function medianLineHeight(layout: ReceiptLayout | null): number {
  if (!layout || layout.lines.length === 0) return 0;
  const heights = layout.lines.map((line) => line.height).filter((h) => h > 0);
  if (heights.length === 0) return 0;
  const sorted = [...heights].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}
