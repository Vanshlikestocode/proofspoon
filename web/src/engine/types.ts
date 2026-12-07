/** Millimetres, origin top-left of the page as a person sees it. */
export interface Box { x: number; y: number; w: number; h: number }

export interface Char {
  c: string;
  box: Box;
  /** Position in reading space: u runs along the line, v runs down the page when the text is upright. */
  u: number; uEnd: number; vTop: number; vBase: number;
  /** Start and end of the letter's full width, side space included; used to find gaps between words. */
  a: number; aEnd: number;
  size: number;
  font: string;
  weight: number;
  italic: boolean;
  color: [number, number, number];
  stroke: boolean;
  angle: number;
}

export interface Word {
  text: string; chars: Char[]; page: number; box: Box;
  u: number; uEnd: number; vBase: number; size: number; angle: number;
  ocr: boolean;
}

export interface Line {
  text: string; words: Word[]; page: number; box: Box;
  u: number; uEnd: number; vBase: number; size: number; angle: number;
  ocr: boolean;
}

/** fill is null when nothing is filled; undefined when not known. */
export interface Shape { box: Box; segments: number; curved: boolean; fill?: [number, number, number] | null; stroked?: boolean }

export interface RawPage {
  width: number; height: number;
  chars: (Char | null)[]; // null marks a printed space or a break in the text stream
  images: Box[];
  shapes: Shape[];
  annotations: number;
  hidden: string[];
  hiddenBox?: Box;
  badUnicode: number;
  oddAngle: number;
}

export interface OcrWord { text: string; box: Box; confidence: number; page: number }

export interface Pack {
  foodName?: string;
  /** Area of the pack's largest face in cm2; undefined when the user hasn't said. */
  largestFaceCm2?: number;
  pictured?: string[];
  nutritionExempt?: boolean;
}

export interface Label {
  pages: RawPage[];
  lines: Line[];
  /** Was there artwork only OCR could read, and did OCR run? */
  unread: { needed: boolean; ran: boolean; words: number; reason: string };
}

export type CheckId =
  | "allergen-emphasis" | "allergen-reference" | "allergen-missing" | "allergen-statement" | "allergen-claim" | "allergen-unknown"
  | "part-name" | "part-ingredients" | "part-quantity" | "part-date" | "part-address" | "part-nutrition" | "part-lot"
  | "quid" | "xheight" | "qty-height" | "date-wording" | "storage"
  | "nutr-order" | "nutr-units" | "nutr-missing-row" | "nutr-arith"
  | "ingredient-form" | "sweetener" | "scope" | "unreadable";

export interface Finding {
  check: CheckId;
  status: "problem" | "unknown";
  title: string;
  detail: string;
  rule: string;
  target?: string;
  page?: number;
  box?: Box;
}
