export function canonicalizeQuestion(raw: Record<string, any>): {
  doc: Record<string, any>;
  deletes: string[];
};
export function reconcileSolution(sol?: string | null, exp?: string | null): string;
export function unescapeDoubleKatex(s?: string | null): string;
export function escapeSvgAmpersands(s?: string | null): string;
